cd "$(dirname "$0")" && mkdir -p st
# as seen on the phone: circles, in two groups side by side
python3 -c "from PIL import Image;Image.open(\"st/arts.png\").convert(\"RGB\").save(\"../assets/arts.webp\",quality=86,method=6)" || convert st/arts.png -quality 86 ../assets/arts.webp
convert -size 176x176 xc:black -fill white -draw 'circle 88,88 88,3' st/m.png
convert st/arts.png \( st/m.png -write mpr:t +delete -size 880x2112 tile:mpr:t \) -alpha off -compose multiply -composite st/A.png
convert st/A.png -crop 880x1056 +repage +append -resize 1400x st/A2.png; ls -la ../assets/arts.webp
