# Egyptian foods in ProgressXX

The production Food Library includes 175 Egyptian foods and preparations by default. Stable IDs come from the first column of [egyptian-foods.tsv](egyptian-foods.tsv). Existing saved records take precedence over matching catalog names, aliases, and IDs. The app layers the defaults into the existing library and meal picker without uploading 175 rows per account. Edits use the normal account food table and outbox. Favorites, archive choices, and deletion markers use the existing account snapshot.

## Nutrition references and recipe assumptions

- Egypt National Nutrition Institute (2006), as reproduced in the Ministry of Health's [Applied Nutrition](https://www.mohp.gov.eg/theducation/SecondGroup/Therapeutic_nutrition/Term2/Applied_Nutrition/Applied_Nutrition.pdf#page=55). The dataset uses the Bread Baladi and Halawa Tehinia entries.
- USDA [FoodData Central SR Legacy](https://fdc.nal.usda.gov/download-datasets/). Five-digit codes in the recipe source are SR Legacy NDB identifiers.
- Egyptian Journal of Aquatic Biology & Fisheries, [Enhancing the Value Added and Quality Characteristics of Fermented Mullet Fish](https://ejabf.journals.ekb.eg/article_324734_e42ed01f0598786ce1814cf2e2ee2293.pdf#page=9), Table 1, traditional treatment T. Convert dry-basis macros using measured moisture, then estimate energy using 4/4/9 kcal/g.
- Recipe composition examples from [Egyptian recipes](https://engbench.com/recipe.php?cuisine=egyptian) and [Amira's Pantry feteer](https://amiraspantry.com/egyptian-feteer-meshaltet/). The TSV records ProgressXX's explicit finished-portion assumptions and ingredient weights. It uses typical formulations and approximates retained oil, water, and other preparation losses.
- Sugarcane juice models 20 g sugar per 100 ml using the measured soluble-solids range as a guide, assuming about 107 g per 100 ml. Measured soluble solids include other compounds. The [street-vendor study](https://doi.org/10.3389/fsufs.2025.1628211) was conducted in Brazil. Beverage recipes use explicit ingredient weights for the assumed 100 ml finished volume.

In the TSV, a single reference supplies a standard value. A tilde marks a substitute reference for a local food without a matching composition record. A colon separates each ingredient ID from its grams per final 100 g or 100 ml. Recipe values sum each ingredient's published nutrients scaled to its weight. Recipes and proxies carry an estimate label in the library, and users can edit the default amounts with their own product data.

To regenerate the embedded offline catalog, download the USDA **SR-Leg_ASC.zip** archive and run `python3 scripts/build-egyptian-foods.py /path/to/SR-Leg_ASC.zip`.
