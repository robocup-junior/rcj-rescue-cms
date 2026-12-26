# syntax=docker/dockerfile:1
FROM node:24-alpine AS production-dependencies
WORKDIR /opt/rcj-cms
COPY package.json package-lock.json ./
RUN apk add --no-cache --virtual .native-build python3 make g++ \
 && npm ci --omit=dev \
 && npm cache clean --force \
 && apk del .native-build

FROM node:24-alpine AS build
WORKDIR /opt/rcj-cms
# git is needed only to resolve the existing Bower dependencies.
RUN apk add --no-cache git
COPY package.json package-lock.json bower.json .bowerrc ./
RUN npm ci --ignore-scripts \
 && npm run bower:install
COPY . .
RUN npm run build

# The compose development override mounts sources into this stage and watches them.
FROM build AS development
CMD ["npm", "run", "dev"]

FROM node:24-alpine AS runtime
ENV NODE_ENV=production WEB_HOSTPORT=3000 PROCESS_NUM=1
WORKDIR /opt/rcj-cms
# Runtime tools for uploads, archives and PDF fonts. No git, compiler or frontend tooling.
RUN apk add --no-cache ffmpeg zip unzip font-noto-cjk font-noto
COPY --from=production-dependencies /opt/rcj-cms/node_modules ./node_modules
COPY --from=build /opt/rcj-cms/dist/ ./
RUN mkdir -p logs documents cabinet survey backup backupTmp mailAttachment tmp public/signage_content public/signage \
 && chown -R node:node logs documents cabinet survey backup backupTmp mailAttachment tmp public/signage_content public/signage templates
USER node
EXPOSE 3000
# Run Node directly so it receives container signals without an npm parent process.
CMD ["node", "server.js"]
