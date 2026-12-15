import os
import io
import posixpath
import re
import zipfile
import xml.etree.ElementTree as ET
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pymupdf  # PyMuPDF (modern import, replaces deprecated `fitz`)
from dotenv import load_dotenv

load_dotenv()

# Configure Gemini API (using the modern google-genai SDK). Accept the common
# environment variable names so keys copied from Google setup guides work too.
PLACEHOLDER_KEYS = {"mock_key", "your_gemini_api_key", "your_key", "placeholder"}
AI_API_KEY = next(
    (
        value
        for name in ("AI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY")
        if (value := os.getenv(name, "").strip()) and value.lower() not in PLACEHOLDER_KEYS
    ),
    "",
)
AI_MODEL = os.getenv("AI_MODEL", "gemini-3.8-flash").strip() or "gemini-3.8-flash"
genai_client = None

if AI_API_KEY:
    from google import genai
    genai_client = genai.Client(api_key=AI_API_KEY)

app = FastAPI(title="AI Document Processing Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class AnalysisResponse(BaseModel):
    text_content: str
    visual_analysis: str

def analyze_powerpoint(content: bytes) -> tuple[str, str]:
    text_pages = []
    visual_pages = []
    relationship_ns = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    drawing_ns = "http://schemas.openxmlformats.org/drawingml/2006/main"
    package_ns = "http://schemas.openxmlformats.org/package/2006/relationships"
    visual_count = 0
    visual_truncated = False

    try:
        with zipfile.ZipFile(io.BytesIO(content)) as deck:
            slide_paths = [
                path for path in deck.namelist()
                if re.fullmatch(r"ppt/slides/slide\d+\.xml", path)
            ]
            slide_paths.sort(key=lambda path: int(re.search(r"slide(\d+)", path).group(1)))
            if not slide_paths:
                raise ValueError("No PowerPoint slides were found in this file.")

            for slide_number, slide_path in enumerate(slide_paths, start=1):
                root = ET.fromstring(deck.read(slide_path))
                slide_text = [
                    node.text.strip()
                    for node in root.iter(f"{{{drawing_ns}}}t")
                    if node.text and node.text.strip()
                ]
                if slide_text:
                    text_pages.append(f"--- Slide {slide_number} ---\n" + "\n".join(slide_text))

                rels_path = posixpath.join(
                    posixpath.dirname(slide_path), "_rels", posixpath.basename(slide_path) + ".rels"
                )
                if rels_path not in deck.namelist():
                    continue
                rels_root = ET.fromstring(deck.read(rels_path))
                image_targets = {
                    rel.attrib["Id"]: posixpath.normpath(
                        posixpath.join(posixpath.dirname(slide_path), rel.attrib["Target"])
                    )
                    for rel in rels_root.findall(f"{{{package_ns}}}Relationship")
                    if rel.attrib.get("Type", "").endswith("/image")
                    and rel.attrib.get("TargetMode") != "External"
                }
                for blip in root.iter(f"{{{drawing_ns}}}blip"):
                    rel_id = blip.attrib.get(f"{{{relationship_ns}}}embed")
                    image_path = image_targets.get(rel_id)
                    if not image_path or image_path not in deck.namelist():
                        continue
                    if visual_count >= 10:
                        visual_truncated = True
                        break
                    extension = posixpath.splitext(image_path)[1].lower()
                    mime_type = {
                        ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
                        ".gif": "image/gif", ".webp": "image/webp",
                    }.get(extension)
                    if not mime_type:
                        continue
                    visual_count += 1
                    visual_pages.append(f"--- Image on Slide {slide_number} ---\n")
                    visual_pages.append(analyze_image_with_ai(deck.read(image_path), mime_type))
                    if visual_count >= 10:
                        break

        if not text_pages:
            text_pages.append("No selectable text was found in the slides.")
        if not visual_pages:
            visual_pages.append(
                "No embedded pictures were found. Slide text was extracted, but diagrams made from "
                "PowerPoint shapes or charts are not visually analyzed."
            )
        elif visual_truncated:
            visual_pages.append("Visual analysis is limited to 10 embedded images.")
        return "\n\n".join(text_pages), "\n\n".join(visual_pages)
    except (zipfile.BadZipFile, ET.ParseError, KeyError, ValueError) as error:
        raise HTTPException(status_code=400, detail=f"Could not read this PowerPoint file: {error}") from error

def analyze_image_with_ai(image_bytes: bytes, mime_type: str) -> str:
    if genai_client is None:
        return ("MOCK MODE: Visual analysis is unavailable because AI_API_KEY is not set. "
                "The uploaded page or image was received, but a real visual description requires an AI API key.")

    try:
        from google.genai import types

        prompt = """
        You are an AI Educational Accessibility Assistant for blind students.
        Analyze this educational image/diagram/graph/table.
        
        Provide:
        1. Short description
        2. Detailed description
        3. Components/objects
        4. Spatial relationships
        5. Important labels
        6. Relationships between components
        7. Educational meaning
        8. Important observations
        
        IMPORTANT RULES:
        - If visual information is unclear, say: "I cannot determine this reliably from the provided image."
        - Do not fabricate diagram labels, values or relationships.
        - Format the response cleanly in text.
        """

        response = genai_client.models.generate_content(
            model=AI_MODEL,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                prompt,
            ],
        )

        return response.text
    except Exception as e:
        print(f"Error during AI analysis: {e}")
        status = getattr(e, "code", None) or getattr(e, "status_code", None)
        error_text = str(e).lower()
        if status in (401, 403) or "api key" in error_text or "permission" in error_text:
            detail = "Gemini rejected the API key or its permissions. Check AI_API_KEY in ai-service/.env and restart the AI service."
        elif status == 404 or "model" in error_text and ("not found" in error_text or "not supported" in error_text):
            detail = f"The configured Gemini model '{AI_MODEL}' is unavailable for this API key. Set AI_MODEL to an image-capable model available to your account, then restart the AI service."
        elif status == 429 or "quota" in error_text or "rate limit" in error_text or "resource_exhausted" in error_text:
            detail = "Gemini quota or rate limit reached. Check the API key's usage and try again later."
        else:
            detail = "Gemini could not analyze this image. Check the AI service log for the provider error and verify that the image is a valid JPG or PNG."
        raise HTTPException(
            status_code=502,
            detail=detail,
        ) from e

@app.post("/analyze", response_model=AnalysisResponse)
async def analyze_document(file: UploadFile = File(...)):
    text_content = ""
    visual_analysis = ""
    
    try:
        content = await file.read()
        
        filename = (file.filename or "").lower()
        if filename.endswith(".pdf"):
            # Render full pages so vector-drawn diagrams, charts, and labels are analyzed too.
            pdf_document = pymupdf.open(stream=content, filetype="pdf")
            page_limit = min(len(pdf_document), 10)
            for page_num in range(page_limit):
                page = pdf_document.load_page(page_num)
                text_content += page.get_text() + "\n"
                pixmap = page.get_pixmap(matrix=pymupdf.Matrix(1.5, 1.5), alpha=False)
                visual_analysis += f"\n--- Page {page_num + 1} ---\n"
                visual_analysis += analyze_image_with_ai(pixmap.tobytes("png"), "image/png")
            if len(pdf_document) > page_limit:
                visual_analysis += f"\nVisual analysis covered the first {page_limit} pages of {len(pdf_document)}."
            pdf_document.close()
                    
        elif filename.endswith(".pptx"):
            text_content, visual_analysis = analyze_powerpoint(content)
        elif filename.endswith((".jpeg", ".png", ".jpg")):
            # Process direct image upload
            mime_type = f"image/{filename.rsplit('.', 1)[-1]}"
            if mime_type == "image/jpg": mime_type = "image/jpeg"
            visual_analysis += "\n--- Uploaded Image Analysis ---\n"
            visual_analysis += analyze_image_with_ai(content, mime_type)
        else:
            raise HTTPException(status_code=400, detail="Unsupported file type")
            
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
        
    return AnalysisResponse(
        text_content=text_content.strip(),
        visual_analysis=visual_analysis.strip()
    )

class AskRequest(BaseModel):
    question: str
    context: str
    history: str = ""

@app.post("/ask")
async def ask_question_endpoint(request: AskRequest):
    if genai_client is None:
        return {"answer": "AI answers are unavailable because AI_API_KEY is not configured. Add a valid key to ai-service/.env and restart the AI service to get explanations based on this material."}

    try:
        prompt = f"""
        You are an AI Educational Accessibility Assistant for blind students.
        Answer the following question based ONLY on the provided document context.
        If the answer is not present in the context, say: "This information is not clearly available in the uploaded material."
        Keep answers clear, concise, and easy to understand when spoken by a screen reader.
        
        Document Context:
        {request.context}
        
        Conversation History:
        {request.history}
        
        Student Question:
        {request.question}
        """
        
        response = genai_client.models.generate_content(
            model=AI_MODEL,
            contents=prompt,
        )
        return {"answer": response.text.strip()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    return {"status": "ok", "ai_mode": "live" if genai_client else "mock"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
