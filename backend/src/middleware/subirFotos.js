import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

export const DIR_UPLOADS = path.resolve(import.meta.dirname, '../../uploads');
export const MAX_FOTOS = 3;
export const MAX_BYTES = 3 * 1024 * 1024;

const EXTENSIONES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

fs.mkdirSync(DIR_UPLOADS, { recursive: true });

const subir = multer({
    storage: multer.diskStorage({
        destination: DIR_UPLOADS,
        filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSIONES[file.mimetype]}`)
    }),
    limits: { fileSize: MAX_BYTES, files: MAX_FOTOS },
    fileFilter: (_req, file, cb) => {
        if (EXTENSIONES[file.mimetype]) return cb(null, true);
        const err = new Error('Solo se aceptan imágenes JPG, PNG o WebP');
        err.name = 'FotoInvalida';
        cb(err);
    }
}).array('fotos', MAX_FOTOS);

export function subirFotos(req, res, next) {
    subir(req, res, (err) => (err ? next(err) : next()));
}

// El mimetype lo declara el cliente: se confirma con los primeros bytes del archivo
export function esImagenReal(ruta) {
    const fd = fs.openSync(ruta, 'r');
    const b = Buffer.alloc(12);
    fs.readSync(fd, b, 0, 12, 0);
    fs.closeSync(fd);
    const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const png = b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const webp = b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP';
    return jpg || png || webp;
}

export function borrarArchivos(nombres = []) {
    for (const n of nombres) {
        // basename evita que un valor corrupto en BD apunte fuera de uploads
        fs.promises.unlink(path.join(DIR_UPLOADS, path.basename(n))).catch(() => {});
    }
}
