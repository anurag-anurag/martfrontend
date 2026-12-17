export const creativeFormats = {
  'instagram-square': ['Instagram square', 1080, 1080],
  'instagram-portrait': ['Instagram portrait', 1080, 1350],
  'instagram-story': ['Instagram Story', 1080, 1920],
  'whatsapp-status': ['WhatsApp Status', 1080, 1920],
  'whatsapp-poster': ['WhatsApp poster', 1080, 1080],
  'desktop-banner': ['Desktop banner', 1920, 640],
  'laptop-banner': ['Laptop banner', 1440, 600],
  'tablet-banner': ['Tablet banner', 1200, 650],
  'mobile-banner': ['Mobile banner', 800, 800],
  'category-art': ['Category artwork', 512, 512],
  'sia-avatar': ['SIA avatar', 384, 384],
};

// Each set pairs a palette with an image position, a composition and an editable headline.
const styles = [
  ['Champagne Luxury', '#FFF8E7', '#292524', '#E8B574', 'right', 'frame', 'Good things, closer to home'],
  ['Royal Amethyst', '#211D2C', '#FFF8E7', '#E8B574', 'right', 'orbit', 'Surya General Store'],
  ['Minimal Ivory', '#FFFCF5', '#292524', '#C8A97B', 'top', 'line', 'Everyday essentials'],
  ['Emerald Fresh', '#11372D', '#FFF8E7', '#84DAB7', 'left', 'arch', 'Fresh picks'],
  ['Rose Beauty', '#F7E1E8', '#4D273C', '#BC7598', 'top', 'orbit', 'Beauty picks'],
  ['Golden Festival', '#402827', '#FFF8E7', '#F6BB66', 'right', 'star', 'Festival collection'],
  ['Ruby Flash Sale', '#6A1E39', '#FFF7EB', '#F9BEA7', 'right', 'band', 'Flash sale'],
  ['Midnight Premium', '#171423', '#FFF8E7', '#C4A1E8', 'left', 'frame', 'Featured collection'],
  ['New Arrival', '#E8DCFA', '#30203D', '#9A6ABE', 'left', 'stair', 'New arrival'],
  ['Best Seller', '#173A3F', '#F6F6E8', '#D7B870', 'top', 'arch', 'Best seller'],
  ['Cosmetics Collection', '#F8E7DE', '#462941', '#A55C83', 'right', 'stair', 'Cosmetics collection'],
  ['Grocery Special', '#E7EFDC', '#283728', '#81A885', 'left', 'line', 'Grocery special'],
  ['Jewellery Luxury', '#302235', '#FFF6E3', '#E9B682', 'top', 'frame', 'Jewellery collection'],
  ['Personal Care', '#E7EFF0', '#243538', '#7CA6A4', 'right', 'arch', 'Personal care'],
  ['Clearance Sale', '#3F284E', '#FFF8E7', '#F3B2B2', 'left', 'band', 'Clearance sale'],
  ['Diwali', '#392339', '#FFF6E2', '#F5C16E', 'right', 'star', 'Diwali essentials'],
  ['Holi', '#F3DDED', '#432541', '#E28AB6', 'top', 'orbit', 'Happy Holi'],
  ['Dussehra', '#52292A', '#FFF3DF', '#F4B871', 'left', 'star', 'Happy Dussehra'],
  ['Raksha Bandhan', '#FBEBE5', '#48271B', '#CB825A', 'right', 'arch', 'Raksha Bandhan'],
  ['Navratri', '#432647', '#FFF3F1', '#DDA3C6', 'top', 'star', 'Happy Navratri'],
  ['Janmashtami', '#253A55', '#FFF6E1', '#F2C260', 'left', 'orbit', 'Happy Janmashtami'],
  ['Christmas', '#223D34', '#FFF8E7', '#DBADA1', 'right', 'star', 'Merry Christmas'],
  ['New Year', '#25243C', '#FFF8E7', '#E8BD7C', 'top', 'orbit', 'Happy New Year'],
  ['Eid', '#153632', '#FFF8E7', '#C5D4A0', 'left', 'arch', 'Eid Mubarak'],
  ['Independence Day', '#FFF2D9', '#30364D', '#D6863D', 'right', 'band', 'Independence Day'],
  ['Republic Day', '#E4EEE1', '#243C39', '#DAAA66', 'left', 'band', 'Republic Day'],
  ['Wedding season', '#F6E5E8', '#492638', '#CA9D6A', 'top', 'frame', 'Wedding season'],
  ['Summer sale', '#FFF1D6', '#513321', '#F39F65', 'right', 'orbit', 'Summer sale'],
  ['Winter sale', '#E7E7F4', '#302544', '#A892CA', 'left', 'stair', 'Winter sale'],
];

export const creativeTemplates = Object.fromEntries(styles.map(([name, background, foreground, accent, imagePosition, motif, headline]) => [
  name, { name, motif, config: { headline, background, foreground, accent, imagePosition, message: '',
    gradient: true, imageScale: 1, pricePosition: 'inline', fontScale: 1, offerBadge: true, decoration: true, branding: true, variant: '' } },
]));

export const defaultCreativeDesign = {
  title: 'Surya store promotion', template: 'Champagne Luxury', format: 'instagram-square',
  config: creativeTemplates['Champagne Luxury'].config,
};
