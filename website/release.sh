#!/bin/sh
# Starts the site, and puts each blog post live at its own time. It runs in the site's container on our server, so nothing
# outside the server has to remember. The image comes with a folder for every release, named after its time in seconds
# (src/build.mjs --releases). When that time comes, the folder's files are copied into the site.
RELEASES="${RELEASES:-/releases}"
SITE="${SITE:-/srv}"
CHECK_EVERY="${CHECK_EVERY:-30}"

release_due() {
	for folder in "$RELEASES"/*; do
		[ -d "$folder" ] || continue
		[ "${folder##*/}" -le "$(date +%s)" ] || break
		cp -R "$folder/." "$SITE/" && rm -rf "$folder" && echo "Blog: released ${folder##*/}"
	done
}

release_due
while sleep "$CHECK_EVERY"; do release_due; done &
exec "$@"
