# magpiereply.com on the OVH server: the files in website/ served by Caddy with the rules in Caddyfile, behind Traefik (which handles
# HTTPS). Built and published by .github/workflows/website-image.yml.

# The blog, one folder for each moment a post goes live. release.sh puts them on the site when their time comes.
# Node comes from Alpine's packages, so the build needs only one base image: the registry limits anonymous downloads.
FROM public.ecr.aws/docker/library/caddy:2.10-alpine AS blog
RUN apk add --no-cache nodejs
WORKDIR /site
COPY . .
RUN node src/build.mjs --releases /releases

FROM public.ecr.aws/docker/library/caddy:2.10-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY . /srv
# src/ has the posts that aren't live yet.
RUN rm -rf /srv/Caddyfile /srv/release.sh /srv/src
COPY release.sh /usr/local/bin/release.sh
COPY --from=blog /releases /releases
# Stops the build, and so the deploy, when the script or the Caddyfile has a mistake.
RUN RELEASES=/none sh /usr/local/bin/release.sh caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
EXPOSE 8080
# The commit this image is built from, at magpiereply.com/version.json, so a deploy can check it went live.
ARG GIT_COMMIT=""
RUN printf '{"commit":"%s"}\n' "$GIT_COMMIT" > /srv/version.json
ENTRYPOINT ["sh", "/usr/local/bin/release.sh"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
