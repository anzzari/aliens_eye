#!/bin/bash
# Выкладывает игру на GitHub Pages: собирает ветку gh-pages из одной папки игры (без тестов и инструментов) и отправляет её.
# Запуск из корня репозитория после коммита: bash ibex-game/tools/publish_pages.sh
set -e
export GIT_INDEX_FILE="$(mktemp -u)"
git read-tree --empty
git read-tree --prefix= "HEAD:ibex-game"
git rm -r -q -f --cached --ignore-unmatch tests tools server.mjs package.json README.md CHANGELOG.md .gitignore
git update-index --add --cacheinfo 100644,"$(git hash-object -w --stdin </dev/null)",.nojekyll
tree="$(git write-tree)"
parent="$(git rev-parse -q --verify refs/remotes/origin/gh-pages || true)"
commit="$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "Игра $(git log -1 --format=%h HEAD): страница для GitHub Pages")"
rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
git push origin "$commit:refs/heads/gh-pages"
