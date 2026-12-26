import type { Database } from '../src/lib/database.js';

// Deterministic fictional records, independent of the legacy application.
const categories = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Desk', slug: 'desk' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Home', slug: 'home' },
  { id: '10000000-0000-4000-8000-000000000003', name: 'Travel', slug: 'travel' }
];

type Sample = { name: string; image: string; about: string };
// In product order: Desk, Home, Travel, then Desk again.
const samples: Sample[] = [
  { name: 'Kraft Notebook Pair', image: 'sample-desk', about: 'Two spiral notebooks with plain kraft covers.' },
  { name: 'Stoneware Mug', image: 'sample-home', about: 'A cream mug with a wide handle.' },
  { name: 'Canvas Zip Pouch', image: 'sample-travel', about: 'A flat canvas pouch for cables and chargers.' },
  { name: 'Green Desk Lamp', image: 'desk-lamp', about: 'An adjustable lamp that points light where you work.' },
  { name: 'Sage Cushion Cover', image: 'cushion-cover', about: 'A soft green cover with a hidden zip.' },
  { name: 'Packing Cube Set', image: 'packing-cubes', about: 'Three zipped cubes that keep a suitcase tidy.' },
  { name: 'Grey Felt Desk Mat', image: 'desk-mat', about: 'A felt mat that protects the desk and rolls away.' },
  { name: 'Ribbed Glass Vase', image: 'glass-vase', about: 'A clear vase for a small bunch of flowers.' },
  { name: 'Steel Water Bottle', image: 'water-bottle', about: 'A steel bottle with a loop for carrying.' },
  { name: 'Walnut Pen Tray', image: 'pen-tray', about: 'A shallow wooden tray for pens and clips.' },
  { name: 'Large Stoneware Mug', image: 'sample-home', about: 'A bigger cream mug for long mornings.' },
  { name: 'Canvas Wash Bag', image: 'sample-travel', about: 'A canvas bag for toiletries.' },
  { name: 'Pocket Notebook Pair', image: 'sample-desk', about: 'Two small spiral notebooks that fit in a pocket.' },
  { name: 'Large Cushion Cover', image: 'cushion-cover', about: 'A roomy green cover for a sofa cushion.' },
  { name: 'Weekend Packing Cubes', image: 'packing-cubes', about: 'Three small cubes for a short trip.' },
  { name: 'Compact Desk Lamp', image: 'desk-lamp', about: 'A shorter lamp for a small desk.' },
  { name: 'Glass Bud Vase', image: 'glass-vase', about: 'A little clear vase for one or two stems.' },
  { name: 'Insulated Steel Bottle', image: 'water-bottle', about: 'A double-walled bottle for hot or cold drinks.' },
  { name: 'Wide Felt Desk Mat', image: 'desk-mat', about: 'A longer felt mat for a keyboard and mouse.' },
  { name: 'Cream Coffee Cup', image: 'sample-home', about: 'A small cream cup for a short coffee.' },
  { name: 'Canvas Pencil Case', image: 'sample-travel', about: 'A slim canvas case for pens on the go.' },
  { name: 'Long Walnut Tray', image: 'pen-tray', about: 'A longer wooden tray for a tidy desk.' },
  { name: 'Linen Cushion Cover', image: 'cushion-cover', about: 'A green linen cover with a natural texture.' },
  { name: 'Family Packing Cubes', image: 'packing-cubes', about: 'Three large cubes for shared luggage.' },
  { name: 'Meeting Notebook Pair', image: 'sample-desk', about: 'Two lined notebooks made from recycled paper.' },
  { name: 'Tall Glass Vase', image: 'glass-vase', about: 'A tall clear vase for long stems.' }
];

export async function seedCatalog(database: Database) {
  await database.$transaction(async (tx) => {
    for (const category of categories) {
      await tx.category.upsert({ where: { id: category.id }, create: category, update: category });
    }
    for (const [position, sample] of samples.entries()) {
      const index = position + 1;
      const number = String(index).padStart(2, '0');
      const category = categories[(index - 1) % categories.length]!;
      const data = {
        name: sample.name,
        slug: `sample-item-${number}`,
        description: `${sample.about} Fictional product for this demo.`,
        categoryId: category.id,
        imagePath: `/assets/${sample.image}.webp`,
        priceMinor: index === 2 ? 1100 : 1000 + index * 100,
        stockQuantity: index === 3 ? 0 : 10 + index,
        status: index === 26 ? 'ARCHIVED' as const : index === 24 ? 'DRAFT' as const : 'ACTIVE' as const,
        createdAt: new Date(`2026-01-${number}T00:00:00.000Z`)
      };
      await tx.product.upsert({
        where: { id: `20000000-0000-4000-8000-${String(index).padStart(12, '0')}` },
        create: { id: `20000000-0000-4000-8000-${String(index).padStart(12, '0')}`, ...data }, update: data
      });
    }
  });
}
