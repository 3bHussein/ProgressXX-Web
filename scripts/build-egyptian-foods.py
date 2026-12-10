"""Regenerate the embedded catalog from the USDA SR Legacy ASCII archive."""
import json
import re
import sys
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
columns = ('208', '203', '205', '204')  # kcal, protein, carbohydrate, fat.
nni = {
    'nni-baladi': ('Bread Baladi', [254, 8.8, 52.5, 1]),
    'nni-halawa': ('Halawa Tehinia', [520, 11.2, 57, 27.5]),
}


def read_sr(archive, filename):
    for line in archive.read(filename).decode('latin1').splitlines():
        yield [column.strip('~') for column in line.split('^')]


with ZipFile(sys.argv[1]) as archive:
    descriptions = {row[0]: row[2] for row in read_sr(archive, 'FOOD_DES.txt')}
    nutrients = {}
    for food_id, nutrient_id, value, *_ in read_sr(archive, 'NUT_DATA.txt'):
        if nutrient_id in columns:
            nutrients.setdefault(food_id, {})[nutrient_id] = float(value)

definitions = {}
for line in (root / 'docs/nutrition/egyptian-foods.tsv').read_text().splitlines():
    if not line or line.startswith('#'):
        continue
    slug, english, arabic, aliases, formula, *units = line.split('|')
    assert slug not in definitions and re.fullmatch('[a-z0-9-]+', slug)
    definitions[slug] = (english, arabic, aliases.split(';'), formula, (units or ['g'])[0])


def calculation(key):
    if key == 'feseekh-study':
        # EJABF 28(6), Table 1, traditional fermentation sample T.
        dry_fraction = 1 - 58.79 / 100
        protein, fat, carbs = [value * dry_fraction for value in (54.91, 17.63, 0.76)]
        return [4 * (protein + carbs) + 9 * fat, protein, carbs, fat], [
            'EJABF, Fermented Mullet Fish, Table 1 (T); energy calculated'
        ], True
    if key in nni:
        name, values = nni[key]
        return values, [f'Egypt NNI (2006), {name}'], False
    if key.isdecimal():
        return [nutrients[key][column] for column in columns], [
            f'USDA SR Legacy {key}, {descriptions[key]}'
        ], False
    _, _, _, formula, unit = definitions[key]
    if ':' not in formula:
        values, references, estimated = calculation(formula.lstrip('~'))
        return values, references, estimated or formula.startswith('~')
    values = [0] * len(columns)
    references = set()
    grams = 0
    for component in formula.split():
        ingredient, weight = component.split(':')
        weight = float(weight)
        grams += weight
        component_values, component_references, _ = calculation(ingredient)
        references.update(component_references)
        for index, value in enumerate(component_values):
            values[index] += value * weight / 100
    assert grams == 100 if unit == 'g' else 98 <= grams <= 110, (key, grams)
    return values, sorted(references), True


rows = []
for slug, (english, arabic, aliases, formula, unit) in definitions.items():
    values, sources, estimated = calculation(slug)
    assert all(0 <= value <= 900 for value in values), slug
    # Full ingredient citations can be reconstructed from the versioned TSV and SR archive.
    source = (
        'Recipe estimate · ' + ' / '.join(sorted({
            'Egypt NNI (2006)' if item.startswith('Egypt NNI') else 'USDA SR Legacy'
            for item in sources
        })) if ':' in formula else sources[0]
    )
    if formula.startswith('~'):
        source = 'Proxy · ' + source
    if slug == 'sugarcane':
        source = 'Sugar model · Frontiers 10.3389/fsufs.2025.1628211 · USDA SR Legacy'
    rows.append([slug, english, arabic, aliases, *[round(value, 2) for value in values], unit, source, estimated])

body = '\n'.join('  ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) + ',' for row in rows)
entry = root / 'index.html'
original = entry.read_text()
updated, count = re.subn(r'(?<=// BEGIN EGYPTIAN FOOD DATA\n).*?(?=// END EGYPTIAN FOOD DATA)', lambda _: body + '\n', original, flags=re.S)
assert count == 1
entry.write_text(updated)
print(f'Generated {len(rows)} foods ({sum(row[-1] for row in rows)} estimated)')
