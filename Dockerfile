# The Office TV Camera extension as a zip (the website's "Download the extension" button).
FROM alpine:3.20 AS extension
RUN apk add --no-cache zip
COPY tv/camera-extension/ /build/office-tv-camera/
RUN cd /build && zip -r -X camera-extension.zip office-tv-camera

FROM nginx:1.27-alpine
ENV PORT=8080
COPY deploy/officetv.conf.template /etc/nginx/templates/default.conf.template
COPY tv/ /usr/share/nginx/html/
COPY --from=extension /build/camera-extension.zip /usr/share/nginx/html/camera-extension.zip
