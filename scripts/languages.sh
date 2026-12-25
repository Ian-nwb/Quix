#!/bin/bash
# Runs every puzzle function in every language with the real compilers and compares the answers.
# Skips a language whose compiler is not installed.
set -u
out=${1:-/tmp/quix-languages}
rm -rf "$out"; mkdir -p "$out"
node --experimental-transform-types --no-warnings "$(dirname "$0")/say.ts" "$out" || exit 1
cd "$out" || exit 1
bad=0
compare() { if diff -q want.txt "$1.txt" > /dev/null; then echo "ok    $1: $(wc -l < want.txt) answers"; else echo "WRONG $1"; diff want.txt "$1.txt" | head -${LINES_SHOWN:-12}; bad=1; fi; }
have() { command -v "$1" > /dev/null || { echo "skip  $2"; return 1; }; }
have node ts && { node --experimental-transform-types --no-warnings all.ts > ts.txt 2> ts.err || head -5 ts.err; compare ts; }
have python3 py && { python3 all.py > py.txt 2> py.err || tail -5 py.err; compare py; }
have go go && { go run main.go > go.txt 2> go.err || head -20 go.err; compare go; }
have javac java && { javac -d j Main.java 2> java.err && java -cp j Main > java.txt 2>> java.err || grep -v JAVA_TOOL java.err | head -30; touch java.txt; compare java; }
have php php && { php all.php > php.txt 2> php.err || head -5 php.txt; compare php; }
have rustc rust && { rustc -O --edition 2024 -o rs main.rs 2> rust.err && ./rs > rust.txt || grep -E '^error|-->' rust.err | head -40; touch rust.txt; compare rust; }
have dotnet cs && { mkdir -p cs && cp Program.cs cs/ && cd cs && [ -f cs.csproj ] || dotnet new console --force -n cs -o . > /dev/null 2>&1; cp ../Program.cs . ; dotnet build -v q --nologo > ../cs.err 2>&1 || grep -E ' error ' ../cs.err | head -20; ./bin/Debug/net*/cs > ../cs.txt; cd ..; compare cs; }
exit $bad
