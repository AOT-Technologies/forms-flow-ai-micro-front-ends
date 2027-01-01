# Build context is the REPO ROOT (webpack.formio.js lives outside this package):
#   docker build -f forms-flow-components/Dockerfile .
# base image
FROM node:26.15.1-alpine3.24@sha256:dd6f241b9c59c6b93629e3b597f4581a834bce342b9834a68cd6cb264abe113f AS build-stage

# set working directory
WORKDIR /forms-flow-components/app
 

# add `/app/node_modules/.bin` to $PATH
ENV PATH /forms-flow-components/app/node_modules/.bin:$PATH

RUN apk upgrade --no-cache

# The npm bundled with the base image ships vulnerable undici/tar/brace-expansion/ip-address
RUN npm install -g --ignore-scripts npm@11.21.2

# install and cache app dependencies

COPY forms-flow-components/package-lock.json /forms-flow-components/app/package-lock.json
COPY forms-flow-components/package.json /forms-flow-components/app/package.json

RUN npm ci --force

# Shared webpack helpers, placed one level above the app so the
# repo-relative "../webpack.formio" require resolves as in a checkout
COPY webpack.formio.js /forms-flow-components/

COPY forms-flow-components/ /forms-flow-components/app/

RUN npm run build:webpack


FROM nginx:1.31-alpine3.24-slim@sha256:16e1ee2677b0d3bd86f318c5d92e53e77fd84ee60a51313f712b805367059865 AS production-stage

# set label for image
LABEL Name="formsflow"

RUN mkdir /app
COPY --from=build-stage /forms-flow-components/app/dist /usr/share/nginx/html
COPY forms-flow-components/nginx.conf /etc/nginx/nginx.conf

EXPOSE 8080
WORKDIR /usr/share/nginx/html/config
# COPY .env .
RUN apk upgrade --no-cache && apk add --no-cache bash

# Run as the image's unprivileged "nginx" user (numeric, so Kubernetes
# runAsNonRoot can verify it). nginx.conf listens on 8080 and keeps its pid
# and temp files in /tmp, so no root access is needed at runtime.
USER 101


CMD ["nginx", "-g", "daemon off;"]
