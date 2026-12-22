FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json LICENSE BRANDING.md THIRD_PARTY_NOTICES.md ./
COPY LICENSES/ LICENSES/
COPY renderer/ renderer/
COPY port/web/ port/web/
RUN npm run web:build && chmod 0755 dist/web

FROM python:3.13-slim-bookworm AS runtime
WORKDIR /app
COPY --from=build /app/dist/web/ dist/web/
COPY --from=build /app/port/web/serve.py /app/port/web/policy.json /app/port/web/runtime-files.json port/web/
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["python3", "port/web/serve.py"]
CMD ["--host", "0.0.0.0"]
