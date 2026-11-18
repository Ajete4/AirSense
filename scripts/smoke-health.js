const endpoints = [
  "http://localhost:3001/health",
  "http://localhost:3002/health",
  "http://localhost:3003/health"
];

const results = await Promise.all(endpoints.map(async (url) => {
  const response = await fetch(url);
  const body = await response.json();
  return { url, status: response.status, service: body.service };
}));

for (const result of results) {
  if (result.status !== 200) throw new Error(`${result.url} returned ${result.status}`);
  console.log(`OK ${result.service}: ${result.status}`);
}
