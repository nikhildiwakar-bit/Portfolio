# Office TV website on Railway: serves the tv/ folder as a static site.
FROM nginx:1.27-alpine
ENV PORT=8080
COPY deploy/officetv.conf.template /etc/nginx/templates/default.conf.template
COPY tv/ /usr/share/nginx/html/
