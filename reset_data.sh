#!/bin/bash

# Script to remove data from folders to establish a clean state for building app

echo "reset data for building app"
rm -r data/json/anno/anno_web/*.json
rm data/json/anno/register/*.json
rm -r data/json/anno/register/tmp/*json
rm -r data/json/text/all/*.json
rm -r data/json/text/full/*.json
rm -r data/json/text/mdata/*.json

rm -r data/tei/anno/register/*.xml

rm -r data/ttl/anno/anno_web/*.ttl
rm -r data/ttl/anno/register/*.ttl
rm -r data/ttl/text/all/*.ttl
rm -r data/ttl/text/mdata/*.ttl

rm -r data/txt/anno/register/*.txt
rm -r data/txt/text/all/*.txt

rm -r html/*

echo "reset data for building app done \n"

