import { loadPuter } from './puter';

export async function askPuterForFreeResponse(prompt) {
  const puter = await loadPuter();
  const models = await puter.ai.listModels();
  const freeModel = models.find((model) => model.id?.endsWith(':free'));
  if (!freeModel) {
    throw new Error('Puter does not currently list a free AI model. Try again later.');
  }

  const response = await puter.ai.chat(prompt, {
    model: freeModel.id,
    normalize: true,
    max_tokens: 700,
  });
  const answer = response?.message?.content?.trim();
  if (!answer) throw new Error('Puter returned an empty response. Please try again.');
  return answer;
}
