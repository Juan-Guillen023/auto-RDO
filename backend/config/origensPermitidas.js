/**
 * Converte o texto de CORS_ORIGINS na lista que o `cors` compara, byte a
 * byte, com o cabeçalho Origin do navegador. Por isso cada entrada é
 * normalizada para a forma exata que o navegador envia: sem barra final,
 * sem caminho, host em minúsculas. "https://App.vercel.app/" vira
 * "https://app.vercel.app", que é o que casa de fato.
 *
 * Entrada que não é URL lança erro: melhor o servidor não subir do que subir
 * recusando o frontend em silêncio.
 *
 * @param {string} texto - origens separadas por vírgula
 * @returns {string[]}
 */
function lerOrigensPermitidas(texto) {
  const origens = texto
    .split(',')
    .map((entrada) => entrada.trim())
    .filter(Boolean)
    .map(normalizarOrigem);

  if (origens.length === 0) throw new Error('CORS_ORIGINS não tem nenhuma origem.');
  return [...new Set(origens)];
}

function normalizarOrigem(entrada) {
  let url;
  try {
    url = new URL(entrada);
  } catch {
    throw new Error(`Origem inválida em CORS_ORIGINS: "${entrada}". Use o formato https://app.exemplo.com`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Origem inválida em CORS_ORIGINS: "${entrada}". Use http:// ou https://`);
  }
  return url.origin;
}

module.exports = { lerOrigensPermitidas };
