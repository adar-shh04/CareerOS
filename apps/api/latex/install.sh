#!/bin/sh
# Puts a small LaTeX (TinyTeX) in /opt/tinytex, for turning resumes into PDFs.
set -eu

VERSION=v2026.12.04
SHA256=9c2a0e28f9f2a788dbbfe2697b4716611ce0596924144bbed19b87ccc2a14c63

mkdir -p /opt/tinytex
if [ "$(uname -m)" != x86_64 ]; then
  echo "TinyTeX has no Alpine build for $(uname -m): PDF export will be off."
  exit 0
fi

apk add --no-cache gnupg perl wget tar xz
cd /tmp
wget -qO tinytex.tar.xz "https://github.com/rstudio/tinytex-releases/releases/download/$VERSION/TinyTeX-0-linuxmusl-x86_64-$VERSION.tar.xz"
echo "$SHA256  tinytex.tar.xz" | sha256sum -c -
tar -xJf tinytex.tar.xz -C /opt/tinytex --strip-components=1

export PATH="/opt/tinytex/bin/x86_64-linuxmusl:$PATH"
tlmgr update --self
tlmgr option docfiles 0
tlmgr option srcfiles 0
grep -v '^$' /latex/packages.txt | xargs tlmgr install
# Only pdfLaTeX is used, so the package manager and other engines can go.
cd /opt/tinytex
rm -rf tlpkg texmf-var/web2c/lua* texmf-dist/fonts/afm texmf-dist/fonts/opentype
rm -f bin/*/lua* bin/*/tlmgr

# Fails the build now rather than the first download later.
cd /tmp
rm -f tinytex.tar.xz
pdflatex -interaction=nonstopmode -halt-on-error /latex/check.tex
rm -f check.*
