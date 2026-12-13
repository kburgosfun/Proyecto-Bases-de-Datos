const path = require('path');
const fs = require('fs');
const multer = require('multer');
const AppError = require('../middleware/AppError');

// Carpeta destino de las imágenes. En Docker se define con UPLOAD_DIR (volumen
// compartido con el frontend); en local se usa la carpeta public del frontend.
const DESTINO = process.env.UPLOAD_DIR
  || path.resolve(__dirname, '..', '..', '..', 'frontend', 'public', 'platos');

// Asegura que la carpeta exista.
fs.mkdirSync(DESTINO, { recursive: true });

const almacenamiento = multer.diskStorage({
  destination: (req, file, cb) => cb(null, DESTINO),
  filename: (req, file, cb) => {
    // Nombre único y seguro: timestamp + nombre original saneado.
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path.basename(file.originalname, ext)
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // quita tildes
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'imagen';
    cb(null, `${base}-${Date.now()}${ext}`);
  },
});

function filtro(req, file, cb) {
  const permitidos = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (!permitidos.includes(ext)) {
    return cb(new AppError(422, 'Formato de imagen no permitido (usa png, jpg, webp o gif)'));
  }
  cb(null, true);
}

const subida = multer({
  storage: almacenamiento,
  fileFilter: filtro,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB máx
});

// Middleware que procesa un único archivo con el campo "imagen".
const middlewareImagen = subida.single('imagen');

// Controlador: devuelve la URL pública que se guardará en producto.imagen_url.
function subirImagen(req, res) {
  if (!req.file) throw new AppError(400, 'No se recibió ninguna imagen');
  res.status(201).json({ imagen_url: `/platos/${req.file.filename}` });
}

module.exports = { middlewareImagen, subirImagen };
