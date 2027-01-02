#!/bin/bash

# Script to reset data directory with git operations
# Remove XML and XLSX files, then restore from a specific commit

RESTORE_COMMIT=$(git rev-parse HEAD)
echo "Will restore data from commit: $RESTORE_COMMIT"

echo "Disabling build workflow..."
git mv .github/workflows/build_test.yml .github/workflows/build_test.yml.disabled

echo "Committing workflow disable..."
git commit -m "disable build workflow"

echo "Pushing changes to remote..."
git push

echo "Removing XML files from data/tei/text/..."
git rm data/tei/text/*.xml

echo "Removing XLSX files from data/xlsx/..."
git rm data/xlsx/*.xlsx

echo "Committing removal of TEI and XLSX files..."
git commit -m "remove tei + xlsx"

echo "Pushing changes to remote..."
git push

echo "Enabling build workflow..."
git mv .github/workflows/build_test.yml.disabled .github/workflows/build_test.yml

echo "Committing workflow re-enable..."
git commit -m "enable build workflow"

echo "Pushing changes to remote..."
git push

echo "Checking out data/* from commit $RESTORE_COMMIT..."
git checkout "$RESTORE_COMMIT" -- data/*

echo "Committing re-addition of TEI and XLSX files..."
git commit -m "re-add tei + xlsx"

echo "Pushing changes to remote..."
git push

echo "Data reset complete!"