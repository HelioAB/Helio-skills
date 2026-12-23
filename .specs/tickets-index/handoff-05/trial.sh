set -eu
n=$(mktemp -d ./trial.XXXXXX)
cp note.mjs "$n/"
cd "$n"
id=$(node note.mjs create 春风又绿江南岸)
echo "created $id"
other=$(node note.mjs create 另一篇); test "$id" != "$other"
check(){
 actual=$(node note.mjs open "$id")
 echo "$actual"
 test "$actual" = "$id $1"
 node note.mjs export "$id" "$2"
 printf %s "$1" | cmp - "$2"
}
check 春风又绿江南岸 before.txt
node note.mjs edit "$id" 秋雨
check 秋雨 after.txt
test "$(node note.mjs open "$other")" = "$other 另一篇"
fail(){ if node note.mjs "$@" 2>>errors; then exit 1; fi; }
mkdir "$id.json.tmp"
fail edit "$id" 不该成功
test "$(node note.mjs open "$id")" = "$id 秋雨"
rmdir "$id.json.tmp"
fail export 00000000-0000-0000-0000-000000000000 missing.txt
fail export "$id" "../escape.txt"
fail export "$id" before.txt
test ! -e missing.txt && test ! -e ../escape.txt || exit 1
printf 春风又绿江南岸 | cmp - before.txt
echo "PASS $n $id"
