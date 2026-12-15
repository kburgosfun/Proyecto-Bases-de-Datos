# Build unico para Railway: compila el frontend y lo sirve desde el backend.
FROM node:20-alpine AS front
WORKDIR /front
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY backend/package*.json ./backend/
RUN cd backend && npm ci --omit=dev
COPY backend/ ./backend/
COPY db/ ./db/
COPY --from=front /front/dist ./frontend/dist
ENV NODE_ENV=production UPLOAD_DIR=/app/frontend/dist/platos
WORKDIR /app/backend
EXPOSE 8080
CMD ["sh", "-c", "node scripts/init-db.js && node src/server.js"]
