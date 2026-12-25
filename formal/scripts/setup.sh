#!/usr/bin/env bash
# Installs the provers and the reference model checker, which the runner needs
# besides the packages of the workspace. Prints the environment to export.
set -euo pipefail

directory="${1:-$HOME/.cache/react-formal}"
tlapm="https://github.com/tlaplus/tlapm/releases/download/1.6.0-pre/tlapm-1.6.0-pre-x86_64-linux-gnu.tar.gz"
tlc="https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar"
# v1.8.0 and the tlapm release above are rolling, so only this one has a fixed checksum.
tlc_sha256="936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88"

mkdir -p "$directory"
[ -x "$directory/tlapm/bin/tlapm" ] || curl -fsSL "$tlapm" | tar -xz -C "$directory"
# Not every sha256sum is silent with --status, and what this script prints is run.
check_tlc() { echo "$tlc_sha256  $directory/tla2tools.jar" | sha256sum --check --status > /dev/null 2>&1; }
check_tlc || curl -fsSL -o "$directory/tla2tools.jar" "$tlc"
check_tlc || { echo "The checksum of $tlc is wrong" >&2; exit 1; }

echo "export PATH=\"$directory/tlapm/bin:\$PATH\""
echo "export TLA2TOOLS_JAR=\"$directory/tla2tools.jar\""
