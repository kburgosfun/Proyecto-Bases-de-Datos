const createApp = require('./app');
const config = require('./config');

const app = createApp();

app.listen(config.port, () => {
  console.log(`Backend escuchando en http://localhost:${config.port}`);
});
