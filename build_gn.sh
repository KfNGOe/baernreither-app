echo "Building geonames"

# GN_USERNAME must be set to a registered GeoNames account
# export GN_USERNAME=your_username
if [ -z "$GN_USERNAME" ]; then
    echo "Warning: GN_USERNAME is not set - GeoNames API calls will fail"
fi

node assets/staticSrc/js/build_gn.js

echo "Building geonames done"