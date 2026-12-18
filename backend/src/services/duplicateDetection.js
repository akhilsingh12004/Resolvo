const stopwords = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'when', 'then', 'have',
  'does', 'into', 'your', 'can', 'not', 'are', 'was', 'were', 'but', 'has',
]);

export function preprocess(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopwords.has(word));
}

function documentTerms(issue) {
  return preprocess(`${issue.title || ''} ${issue.description || ''}`);
}

export function cosineSimilarity(left, right) {
  let dot = 0;
  let leftLength = 0;
  let rightLength = 0;
  for (const value of left.values()) leftLength += value ** 2;
  for (const value of right.values()) rightLength += value ** 2;
  for (const [term, value] of left) dot += value * (right.get(term) || 0);
  if (!leftLength || !rightLength) return 0;
  return dot / (Math.sqrt(leftLength) * Math.sqrt(rightLength));
}

export function tfidfVectors(documents) {
  const tokenLists = documents.map(documentTerms);
  const documentFrequency = new Map();
  for (const tokens of tokenLists) {
    for (const term of new Set(tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    }
  }

  return tokenLists.map((tokens) => {
    const counts = new Map();
    for (const term of tokens) counts.set(term, (counts.get(term) || 0) + 1);
    const vector = new Map();
    for (const [term, count] of counts) {
      const tf = count / tokens.length;
      const idf = Math.log((documents.length + 1) / ((documentFrequency.get(term) || 0) + 1)) + 1;
      vector.set(term, tf * idf);
    }
    return vector;
  });
}

export function findPotentialDuplicates(candidate, existingIssues, threshold = 0.75) {
  if (!candidate?.title?.trim() || !Array.isArray(existingIssues) || existingIssues.length === 0) return [];
  const normalizedTitle = candidate.title.trim().toLowerCase();
  const exact = existingIssues
    .filter((issue) => issue.title?.trim().toLowerCase() === normalizedTitle)
    .map((issue) => ({ issue, similarity: 1, match: 'exact-title' }));
  if (exact.length) return exact.slice(0, 5);
  if (existingIssues.length < 10) return [];

  const corpus = [candidate, ...existingIssues];
  const vectors = tfidfVectors(corpus);
  return existingIssues
    .map((issue, index) => ({
      issue,
      similarity: cosineSimilarity(vectors[0], vectors[index + 1]),
      match: 'text-similarity',
    }))
    .filter((result) => result.similarity >= threshold)
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, 5);
}
