// Recipes calculated by the app's own mixing engine for these spots (Gamblin starter set)
const SPOTS = [
  {
    "name": "Headscarf",
    "hex": "#698DB8",
    "mix": "#6b8fbb",
    "match": "Excellent",
    "paints": [
      [
        12,
        "Titanium White",
        "#FAFAF5"
      ],
      [
        8,
        "Ultramarine Blue",
        "#3645C3"
      ],
      [
        1,
        "Ivory Black",
        "#1D1D1E"
      ]
    ]
  },
  {
    "name": "Cheek",
    "hex": "#E7BC9F",
    "mix": "#deb69a",
    "match": "Excellent",
    "paints": [
      [
        20,
        "Titanium White",
        "#FAFAF5"
      ],
      [
        2,
        "Burnt Sienna",
        "#652D1B"
      ],
      [
        1,
        "Yellow Ochre",
        "#B87724"
      ]
    ]
  },
  {
    "name": "Shadow under the ear",
    "hex": "#5D4837",
    "mix": "#5e4936",
    "match": "Excellent",
    "paints": [
      [
        10,
        "Burnt Sienna",
        "#652D1B"
      ],
      [
        3,
        "Ultramarine Blue",
        "#3645C3"
      ],
      [
        2,
        "Titanium White",
        "#FAFAF5"
      ]
    ]
  },
  {
    "name": "Lips",
    "hex": "#A95548",
    "mix": "#a9584b",
    "match": "Excellent",
    "paints": [
      [
        6,
        "Burnt Sienna",
        "#652D1B"
      ],
      [
        4,
        "Titanium White",
        "#FAFAF5"
      ],
      [
        1,
        "Alizarin Permanent",
        "#A61735"
      ]
    ]
  },
  {
    "name": "Yellow cloth",
    "hex": "#E5CD9E",
    "mix": "#e7c993",
    "match": "Very good",
    "paints": [
      [
        20,
        "Titanium White",
        "#FAFAF5"
      ],
      [
        2,
        "Cadmium Yellow Light",
        "#FFD700"
      ],
      [
        1,
        "Burnt Sienna",
        "#652D1B"
      ]
    ]
  },
  {
    "name": "Jacket",
    "hex": "#A0875C",
    "mix": "#9d895c",
    "match": "Excellent",
    "paints": [
      [
        4,
        "Yellow Ochre",
        "#B87724"
      ],
      [
        3,
        "Titanium White",
        "#FAFAF5"
      ],
      [
        1,
        "Burnt Umber",
        "#362B25"
      ]
    ]
  }
];

const rings = [...document.querySelectorAll('.spot')];
const byId = id => document.getElementById(id);

function show(n) {
    const spot = SPOTS[n];
    rings.forEach((ring, i) => ring.setAttribute('aria-pressed', String(i === n)));
    byId('photo').style.background = spot.hex;
    byId('mix').style.background = spot.mix;
    byId('name').textContent = spot.name;
    byId('quality').textContent = `Estimated match: ${spot.match}`;
    const most = Math.max(...spot.paints.map(([parts]) => parts));
    byId('paints').replaceChildren(...spot.paints.map(([parts, name, hex]) => {
        const row = document.createElement('li');
        const dab = document.createElement('i');
        const size = 14 + 20 * Math.sqrt(parts / most);
        dab.style.cssText = `width:${size}px;height:${size}px;background:${hex}`;
        const cell = document.createElement('span');
        cell.className = 'dab';
        cell.append(dab);
        const label = document.createElement('span');
        label.textContent = name;
        const amount = document.createElement('b');
        amount.textContent = `${parts} ${parts === 1 ? 'part' : 'parts'}`;
        row.append(cell, label, amount);
        return row;
    }));
}

if (rings.length) {
    rings.forEach((ring, i) => ring.addEventListener('click', () => show(i)));
    show(0);
}
