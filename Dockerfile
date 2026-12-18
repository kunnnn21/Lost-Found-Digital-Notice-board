FROM node:22-alpine AS client-build
WORKDIR /workspace/client
COPY app/client/package*.json ./
RUN npm ci
COPY app/client/ ./
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /workspace
ENV NODE_ENV=production
ENV SERVE_STATIC=true
ENV PORT=5000

COPY app/server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY app/server/ ./server/
COPY --from=client-build /workspace/client/dist ./client/dist

EXPOSE 5000
CMD ["node", "server/src/index.js"]
