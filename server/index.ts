import app from './app.js';

const PORT = parseInt(process.env.PORT || '3001', 10);

app.listen(PORT, () => {
  console.log(`Academic Resource Hub API listening on http://localhost:${PORT}`);
});
