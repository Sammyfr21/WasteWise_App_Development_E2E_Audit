export interface EducationGuide {
  key: string;
  title: string;
  color: string;
  icon: string;
  whatGoesIn: string[];
  keepOut: string[];
  howToPrepare: string[];
  didYouKnow: string;
}

export const EDUCATION_GUIDES: EducationGuide[] = [
  {
    key: 'plastic', title: 'Plastic', color: '#1565C0', icon: 'bottle-soda-outline',
    whatGoesIn: ['Water bottles (PET)', 'Sachet water bags', 'Plastic containers', 'Detergent bottles'],
    keepOut: ['Styrofoam', 'Plastic bags with food residue', 'Medical plastics'],
    howToPrepare: ['Empty and rinse containers', 'Remove caps and labels if possible', 'Flatten bottles to save space', 'Collect in a clean bag'],
    didYouKnow: 'Sachet water bags are made from recyclable LDPE plastic. Collecting them helps reduce plastic waste in Ghana\'s waterways.',
  },
  {
    key: 'paper', title: 'Paper & Cardboard', color: '#795548', icon: 'package-variant',
    whatGoesIn: ['Newspapers and magazines', 'Cardboard boxes', 'Office paper', 'Books and notebooks'],
    keepOut: ['Waxed paper', 'Tissue paper', 'Paper with food stains'],
    howToPrepare: ['Remove tape and staples', 'Flatten cardboard boxes', 'Keep paper dry', 'Bundle with string or place in a bag'],
    didYouKnow: 'Recycling one tonne of paper saves 17 trees and 26,500 litres of water.',
  },
  {
    key: 'metal', title: 'Metal', color: '#546E7A', icon: 'silverware-fork-knife',
    whatGoesIn: ['Aluminium cans', 'Steel cans', 'Metal lids', 'Clean aluminium foil'],
    keepOut: ['Aerosol cans', 'Paint cans', 'Sharp metal objects'],
    howToPrepare: ['Rinse cans clean', 'Crush cans to save space', 'Collect metal lids separately', 'Keep in a sturdy container'],
    didYouKnow: 'Aluminium cans can be recycled and back on shelves within 60 days.',
  },
  {
    key: 'glass', title: 'Glass', color: '#00897B', icon: 'glass-fragile',
    whatGoesIn: ['Glass bottles', 'Glass jars', 'Drinking glasses'],
    keepOut: ['Mirrors', 'Window glass', 'Light bulbs', 'Ceramics'],
    howToPrepare: ['Rinse containers', 'Remove metal lids', 'Handle with care', 'Sort by colour if possible'],
    didYouKnow: 'Glass is 100% recyclable and can be recycled endlessly without losing quality.',
  },
  {
    key: 'organic', title: 'Organic & Composting', color: '#2E7D32', icon: 'food-apple-outline',
    whatGoesIn: ['Fruit and vegetable peels', 'Eggshells', 'Coffee grounds', 'Garden trimmings'],
    keepOut: ['Meat and fish', 'Dairy products', 'Cooking oil', 'Diseased plants'],
    howToPrepare: ['Cut into small pieces', 'Mix green and brown materials', 'Keep moist but not wet', 'Turn the pile every few days'],
    didYouKnow: 'Composting at home can reduce your household waste by up to 30%.',
  },
  {
    key: 'e_waste', title: 'E-Waste', color: '#F57C00', icon: 'laptop',
    whatGoesIn: ['Old phones and tablets', 'Laptops and keyboards', 'Chargers and cables', 'Batteries'],
    keepOut: ['Appliances with refrigerant', 'CRT monitors (take to specialist)'],
    howToPrepare: ['Remove personal data', 'Keep small accessories together', 'Do not break or burn', 'Take to a certified drop-off point'],
    didYouKnow: 'Ghana\'s Agbogbloshie was once the world\'s largest e-waste dumpsite. Proper recycling prevents toxic pollution.',
  },
  {
    key: 'sanitation', title: 'Sanitation Tips', color: '#7B1FA2', icon: 'medkit',
    whatGoesIn: ['Keep waste bins covered', 'Wash hands after handling waste', 'Use gloves when sorting'],
    keepOut: ['Never burn waste in open air', 'Do not dump waste in drains'],
    howToPrepare: ['Line bins with bags', 'Clean bins weekly', 'Store waste in a shaded area', 'Dispose of waste on schedule'],
    didYouKnow: 'Open waste burning is a leading cause of air pollution in many Ghanaian communities.',
  },
  {
    key: 'community', title: 'Community Cleanliness', color: '#C62828', icon: 'people',
    whatGoesIn: ['Organise community clean-ups', 'Report illegal dumping', 'Educate children about waste'],
    keepOut: ['Dumping waste in waterways', 'Leaving waste in public spaces'],
    howToPrepare: ['Set a weekly clean-up day', 'Provide bins at public gathering points', 'Reward consistent waste sorters', 'Share tips on community boards'],
    didYouKnow: 'Communities that clean up together see a 40% reduction in waterborne diseases.',
  },
];
