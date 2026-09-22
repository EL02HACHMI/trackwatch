FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/database/package.json packages/database/package.json
RUN npm install
COPY . .
RUN npm run db:generate && npm run build -w @trackwatch/shared && npm run build -w @trackwatch/database && npm run build -w @trackwatch/api
EXPOSE 4000
CMD ["npm", "run", "start", "-w", "@trackwatch/api"]
