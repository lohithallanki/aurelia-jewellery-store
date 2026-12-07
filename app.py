from functools import wraps
import os
import secrets
import sqlite3
from pathlib import Path
from flask import Flask, g, jsonify, render_template, request, session
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get('AURELIA_DB_PATH') or (Path('/tmp/aurelia.db') if os.environ.get('VERCEL') else BASE_DIR / 'aurelia.db'))
SECRET_KEY_FILE = BASE_DIR / '.secret_key'

CATEGORIES = ('Earrings', 'Necklaces', 'Rings', 'Bracelets')
ORDER_STATUSES = ('Order placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled')


def load_secret_key() -> str:
    env_key = os.environ.get('SECRET_KEY')
    if env_key:
        return env_key
    if SECRET_KEY_FILE.exists():
        return SECRET_KEY_FILE.read_text(encoding='utf-8').strip()
    generated = secrets.token_hex(32)
    # Vercel's deployment bundle is read-only. Use an environment variable
    # named SECRET_KEY there so sessions remain stable across function instances.
    if not os.environ.get('VERCEL'):
        SECRET_KEY_FILE.write_text(generated, encoding='utf-8')
    return generated


app = Flask(__name__)
app.secret_key = load_secret_key()
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Lax',
)

SEED_PRODUCTS = [
    ('Celeste Gold Hoops', 'Earrings',
        '18K gold-plated brass',
        2499,
        2999,
        'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85',
        'Sculpted lightweight hoops designed for effortless transition from morning coffee to evening dinner.',
        18,
    ),
    ('Mira Pearl Drops', 'Earrings',
        'Freshwater-style pearls',
        1899,
        2299,
        'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85',
        'Lustrous baroque-inspired pearl drops suspended from delicate hypoallergenic posts.',
        14,
    ),
    ('Solitaire Glow Ring', 'Rings',
        '925 sterling silver',
        3299,
        None,
        'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85',
        'A luminous cubic-zirconia solitaire set in polished 925 sterling silver for timeless daily sparkle.',
        12,
    ),
    ('Aurelia Tennis Bracelet', 'Bracelets',
        '18K gold-plated brass',
        4599,
        5299,
        'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85',
        'Hand-set continuous stones in a fluid warm gold silhouette that catches the light from every angle.',
        9,
    ),
    ('Serene Pendant Necklace', 'Necklaces',
        '18K gold-plated brass',
        3799,
        None,
        'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85',
        'An heirloom-inspired medallion pendant on an adjustable fine chain, made for layering or solo wear.',
        16,
    ),
    ('Luna Layered Chain', 'Necklaces',
        'Gold vermeil finish',
        2899,
        3499,
        'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85',
        'Dual-strand herringbone and box-link chain crafted in thick gold vermeil over sterling silver.',
        20,
    ),
    ('Iris Statement Ring', 'Rings',
        '925 sterling silver',
        2199,
        None,
        'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85',
        'Architectural organic curves shaped to stack seamlessly or anchor a minimalist ring edit.',
        15,
    ),
    ('Daisy Charm Bracelet', 'Bracelets',
        'Gold-plated stainless steel',
        1699,
        1999,
        'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85',
        'Water-resistant dainty link bracelet finished with petite floral charms for everyday joy.',
        22,
    ),
    ('Aurora Crystal Studs', 'Earrings', '925 sterling silver', 1499, 1799, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Brilliant crystal studs with a refined sparkle for everyday styling.', 24),
    ('Rosegold Twist Hoops', 'Earrings', '18K rose-gold plated brass', 2199, None, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Sculptural twisted hoops with a soft rose-gold finish.', 18),
    ('Ivory Bloom Jhumkas', 'Earrings', 'Gold-plated alloy', 2699, 3199, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Floral-inspired jhumkas that bring a graceful traditional touch.', 12),
    ('Midnight Onyx Drops', 'Earrings', 'Gold-plated brass and onyx', 2399, None, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Deep onyx accents framed in a delicate drop silhouette.', 15),
    ('Pearl Arc Climbers', 'Earrings', 'Freshwater-style pearls', 1999, 2399, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'A modern ear-climber design dotted with luminous pearl details.', 20),
    ('Golden Petal Studs', 'Earrings', '18K gold-plated brass', 1299, None, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Petal-shaped studs with a polished finish and delicate profile.', 26),
    ('Sapphire Halo Earrings', 'Earrings', 'Rhodium-plated brass', 2899, 3399, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Blue-toned halo stones add a vivid accent to evening looks.', 10),
    ('Dainty Star Huggies', 'Earrings', 'Gold-plated stainless steel', 1599, None, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Tiny star details on comfortable huggie hoops for daily wear.', 22),
    ('Amethyst Teardrop Earrings', 'Earrings', 'Gold-plated brass with glass stone', 2499, 2999, 'https://images.unsplash.com/photo-1708222171064-15cbb2bb1744?auto=format&fit=crop&w=900&q=85', 'Soft violet teardrop stones bring a subtle statement to your edit.', 13),
    ('Golden Hour Collar', 'Necklaces', '18K gold-plated brass', 4299, 4899, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A sleek collar necklace designed to sit beautifully along the neckline.', 11),
    ('Pearl Strand Classic', 'Necklaces', 'Freshwater-style pearls', 3599, None, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A timeless pearl strand for celebrations and elegant everyday dressing.', 14),
    ('Dainty Heart Pendant', 'Necklaces', '925 sterling silver', 1999, 2299, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A petite heart pendant on a fine adjustable chain.', 25),
    ('Celestial Moon Chain', 'Necklaces', 'Gold vermeil finish', 2799, None, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A crescent moon charm with delicate celestial detailing.', 19),
    ('Emerald Solitaire Necklace', 'Necklaces', 'Rhodium-plated brass', 3199, 3699, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A vivid green centre stone makes this pendant a graceful focal point.', 9),
    ('Riviera Paperclip Chain', 'Necklaces', '18K gold-plated stainless steel', 2499, None, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A contemporary paperclip chain with a clean, confident silhouette.', 21),
    ('Rose Quartz Lariat', 'Necklaces', 'Gold-plated brass with rose quartz', 3399, 3899, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A flowing lariat necklace finished with a soft blush stone.', 12),
    ('Vintage Coin Pendant', 'Necklaces', 'Antique-finish brass', 2299, None, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'An antique-inspired coin pendant made for effortless layering.', 16),
    ('Twilight Bead Necklace', 'Necklaces', 'Gold-plated brass and glass beads', 2899, 3299, 'https://images.unsplash.com/photo-1689775707172-cceca4ce565a?auto=format&fit=crop&w=900&q=85', 'A fine bead necklace that adds texture and a little evening shimmer.', 17),
    ('Eternal Pavé Band', 'Rings', '925 sterling silver', 2799, 3299, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A slim pavé band that stacks beautifully with your favourite rings.', 20),
    ('Rose Quartz Signet', 'Rings', 'Rose-gold plated brass', 2499, None, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A modern signet silhouette topped with a soft rose-toned stone.', 13),
    ('Clover Open Ring', 'Rings', '18K gold-plated brass', 1899, 2199, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'An adjustable open ring with delicate clover-inspired detailing.', 24),
    ('Midnight Onyx Ring', 'Rings', '925 sterling silver and onyx', 2999, None, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A polished dark centre stone gives this silver ring a bold finish.', 8),
    ('Pearl Crown Ring', 'Rings', 'Gold-plated brass', 2199, 2599, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A luminous pearl-inspired centre framed by a delicate crown setting.', 15),
    ('Twist Promise Band', 'Rings', '925 sterling silver', 1699, None, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'Intertwined polished bands symbolise connection in a minimalist design.', 27),
    ('Blue Topaz Halo Ring', 'Rings', 'Rhodium-plated brass', 3499, 3999, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A sky-blue centre stone surrounded by a sparkling halo.', 10),
    ('Golden Wave Ring', 'Rings', '18K gold-plated stainless steel', 1499, None, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A fluid wave-shaped ring with a smooth, comfortable profile.', 23),
    ('Flora Cluster Ring', 'Rings', 'Gold-plated brass with cubic zirconia', 2699, 3099, 'https://images.unsplash.com/photo-1589674799058-82430f276350?auto=format&fit=crop&w=900&q=85', 'A floral cluster of clear stones adds a romantic finishing touch.', 12),
    ('Satin Bangle Duo', 'Bracelets', '18K gold-plated brass', 2999, 3499, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'Two sleek bangles designed to be worn together or separately.', 16),
    ('Pearl Tennis Bracelet', 'Bracelets', 'Freshwater-style pearls and brass', 3899, None, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'Pearl accents meet a delicate tennis silhouette for understated elegance.', 11),
    ('Twinkle Chain Bracelet', 'Bracelets', 'Gold-plated stainless steel', 1799, 2099, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'A fine chain bracelet with tiny light-catching details.', 28),
    ('Clover Link Bracelet', 'Bracelets', '18K gold-plated brass', 2399, None, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'Clover motifs add a playful signature to this polished link bracelet.', 19),
    ('Silver Cuff Minimal', 'Bracelets', '925 sterling silver', 3299, 3799, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'An open silver cuff with a clean sculptural shape.', 9),
    ('Rosegold Charm Chain', 'Bracelets', 'Rose-gold plated brass', 1999, None, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'A delicate charm chain in a warm rose-gold tone.', 21),
    ('Ocean Blue Beaded Bracelet', 'Bracelets', 'Gold-plated brass and glass beads', 1599, 1899, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'Blue glass beads bring a fresh pop of colour to your wrist stack.', 17),
    ('Infinity Knot Bracelet', 'Bracelets', '925 sterling silver', 2199, None, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'An elegant infinity knot charm on an adjustable silver chain.', 14),
    ('Golden Link Statement', 'Bracelets', '18K gold-plated stainless steel', 2799, 3199, 'https://images.unsplash.com/photo-1716537817238-13298c24016f?auto=format&fit=crop&w=900&q=85', 'Bold interlocking links create a modern statement bracelet.', 12),
]


def get_db() -> sqlite3.Connection:
    if 'db' not in g:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute('PRAGMA foreign_keys = ON')
        g.db = conn
    return g.db


@app.teardown_appcontext
def close_db(_exc=None) -> None:
    conn = g.pop('db', None)
    if conn is not None:
        conn.close()


def init_db() -> None:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        conn.executescript(
            '''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                is_admin INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                material TEXT DEFAULT '',
                price INTEGER NOT NULL,
                compare_price INTEGER,
                image TEXT DEFAULT '',
                description TEXT DEFAULT 'Designed to make every day feel special.',
                stock INTEGER DEFAULT 20,
                active INTEGER DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subtotal INTEGER NOT NULL,
                shipping_fee INTEGER NOT NULL DEFAULT 0,
                total INTEGER NOT NULL,
                address TEXT NOT NULL,
                phone TEXT NOT NULL,
                payment TEXT NOT NULL,
                status TEXT DEFAULT 'Order placed',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            );
            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                product_id INTEGER,
                name TEXT NOT NULL,
                price INTEGER NOT NULL,
                qty INTEGER NOT NULL,
                FOREIGN KEY(order_id) REFERENCES orders(id)
            );
            CREATE TABLE IF NOT EXISTS newsletter_subscribers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS contact_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            '''
        )

        # Ensure backwards compatibility if an older aurelia.db already exists
        prod_cols = {row['name'] for row in conn.execute('PRAGMA table_info(products)').fetchall()}
        if 'compare_price' not in prod_cols:
            conn.execute('ALTER TABLE products ADD COLUMN compare_price INTEGER')

        order_cols = {row['name'] for row in conn.execute('PRAGMA table_info(orders)').fetchall()}
        if 'subtotal' not in order_cols:
            conn.execute('ALTER TABLE orders ADD COLUMN subtotal INTEGER NOT NULL DEFAULT 0')
        if 'shipping_fee' not in order_cols:
            conn.execute('ALTER TABLE orders ADD COLUMN shipping_fee INTEGER NOT NULL DEFAULT 0')

        # Add any catalogue seed items that are missing without overwriting
        # products already present in the customer's database.
        existing_names = {
            row['name'] for row in conn.execute('SELECT name FROM products').fetchall()
        }
        missing_products = [item for item in SEED_PRODUCTS if item[0] not in existing_names]
        if missing_products:
            conn.executemany(
                '''
                INSERT INTO products(name, category, material, price, compare_price, image, description, stock)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                missing_products,
            )

        # Correct image URLs for products already stored in older databases.
        # The previous seed logic only inserted missing products, leaving old
        # cross-category image assignments untouched.
        # Give every seeded catalogue item its own category-aware artwork URL.
        # This avoids assigning one shared photograph to all products in a category.
        conn.execute(
            "UPDATE products SET image = '/product-art/' || id || '.svg' WHERE name IN ({})".format(
                ','.join('?' for _ in SEED_PRODUCTS)
            ),
            [item[0] for item in SEED_PRODUCTS],
        )

        if not conn.execute('SELECT id FROM users WHERE email = ?', ('admin@aurelia.store',)).fetchone():
            conn.execute(
                'INSERT INTO users(name, email, password, is_admin) VALUES (?, ?, ?, 1)',
                ('AURELIA Admin', 'admin@aurelia.store', generate_password_hash('Aurelia@123')),
            )

        conn.commit()
    finally:
        conn.close()


init_db()


def current_user():
    uid = session.get('uid')
    if not uid:
        return None
    return get_db().execute(
        'SELECT id, name, email, is_admin FROM users WHERE id = ?', (uid,)
    ).fetchone()


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not current_user():
            return jsonify(error='Please sign in to continue.'), 401
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify(error='Please sign in.'), 401
        if not user['is_admin']:
            return jsonify(error='Admin access required.'), 403
        return fn(*args, **kwargs)

    return wrapper


def serialize_user(user) -> dict | None:
    if not user:
        return None
    return {
        'id': user['id'],
        'name': user['name'],
        'email': user['email'],
        'is_admin': bool(user['is_admin']),
    }


def parse_product_payload(data: dict) -> tuple[dict | None, str | None]:
    name = (data.get('name') or '').strip()
    category = (data.get('category') or '').strip()
    material = (data.get('material') or '').strip()
    image = (data.get('image') or '').strip()
    description = (data.get('description') or 'Designed to make every day feel special.').strip()

    if not name or category not in CATEGORIES:
        return None, 'Provide a product name and a valid category.'

    try:
        price = int(data['price'])
        stock = int(data.get('stock', 20))
        compare_raw = data.get('compare_price')
        compare_price = int(compare_raw) if compare_raw not in (None, '', 0, '0') else None
    except (KeyError, TypeError, ValueError):
        return None, 'Price and stock must be valid whole numbers.'

    if price <= 0 or stock < 0:
        return None, 'Price must be positive and stock cannot be negative.'

    if compare_price is not None and compare_price <= price:
        compare_price = None

    return {
        'name': name,
        'category': category,
        'material': material,
        'price': price,
        'compare_price': compare_price,
        'image': image,
        'description': description,
        'stock': stock,
    }, None


@app.get('/')
def home():
    return render_template('index.html')


@app.get('/product-art/<int:pid>.svg')
def product_art(pid: int):
    from flask import Response
    import html

    product = get_db().execute(
        'SELECT name, category, material FROM products WHERE id = ? AND active = 1',
        (pid,),
    ).fetchone()
    if not product:
        return '', 404

    category = product['category']
    palettes = [
        ('#d9b46d', '#f5e7c7', '#8b6536'),
        ('#c7cbd2', '#f7f2e8', '#8d9aa8'),
        ('#b98a68', '#f1d8c8', '#79513e'),
        ('#d5bd82', '#e8e0c9', '#7f755d'),
        ('#9daec2', '#dce6f0', '#526b89'),
        ('#b6a0c7', '#eee3f2', '#705b83'),
        ('#c8a5a0', '#f4e1df', '#986e70'),
        ('#a9b8a0', '#e3eadf', '#62745d'),
    ]
    a, b, dark = palettes[(pid * 7) % len(palettes)]
    variant = pid % 4
    title = html.escape(product['name'])
    common = f'<defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{b}"/><stop offset=".5" stop-color="{a}"/><stop offset="1" stop-color="{dark}"/></linearGradient><radialGradient id="gem"><stop stop-color="#fff"/><stop offset=".55" stop-color="{b}"/><stop offset="1" stop-color="{a}"/></radialGradient></defs>'
    if category == 'Earrings':
        if variant == 0:
            shape = '<ellipse cx="145" cy="170" rx="35" ry="53" fill="none" stroke="url(#metal)" stroke-width="11"/><ellipse cx="255" cy="170" rx="35" ry="53" fill="none" stroke="url(#metal)" stroke-width="11"/>'
        elif variant == 1:
            shape = '<path d="M145 110 L145 145 M255 110 L255 145" stroke="url(#metal)" stroke-width="9"/><circle cx="145" cy="175" r="27" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/><circle cx="255" cy="175" r="27" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>'
        elif variant == 2:
            shape = '<path d="M145 105 L145 145 L115 205 Q145 235 175 205 L145 145 M255 105 L255 145 L225 205 Q255 235 285 205 L255 145" fill="url(#gem)" stroke="url(#metal)" stroke-width="8"/>'
        else:
            shape = '<path d="M145 110 C95 135 105 205 145 225 C185 205 195 135 145 110 M255 110 C205 135 215 205 255 225 C295 205 305 135 255 110" fill="none" stroke="url(#metal)" stroke-width="12"/><circle cx="145" cy="170" r="9" fill="url(#gem)"/><circle cx="255" cy="170" r="9" fill="url(#gem)"/>'
    elif category == 'Necklaces':
        shape = '<path d="M65 75 Q200 330 335 75" fill="none" stroke="url(#metal)" stroke-width="9"/>' + (
            '<circle cx="200" cy="260" r="35" fill="url(#gem)" stroke="url(#metal)" stroke-width="9"/>' if variant == 0 else
            '<path d="M200 220 L242 265 L200 310 L158 265 Z" fill="url(#gem)" stroke="url(#metal)" stroke-width="8"/>' if variant == 1 else
            '<path d="M200 220 C160 190 135 245 200 300 C265 245 240 190 200 220Z" fill="url(#gem)" stroke="url(#metal)" stroke-width="8"/>' if variant == 2 else
            '<circle cx="200" cy="265" r="30" fill="none" stroke="url(#metal)" stroke-width="12"/><circle cx="200" cy="265" r="9" fill="url(#gem)"/>'
        )
    elif category == 'Rings':
        shape = '<ellipse cx="200" cy="205" rx="82" ry="52" fill="none" stroke="url(#metal)" stroke-width="19"/>' + (
            '<circle cx="200" cy="139" r="27" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>' if variant == 0 else
            '<path d="M200 105 L232 140 L200 175 L168 140 Z" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>' if variant == 1 else
            '<circle cx="200" cy="139" r="24" fill="none" stroke="url(#metal)" stroke-width="10"/>' if variant == 2 else
            '<path d="M200 110 C160 80 145 130 200 172 C255 130 240 80 200 110Z" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>'
        )
    else:
        shape = '<path d="M85 210 C85 80 315 80 315 210" fill="none" stroke="url(#metal)" stroke-width="20" stroke-linecap="round"/>' + (
            '<circle cx="200" cy="92" r="22" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>' if variant == 0 else
            '<path d="M200 65 L224 95 L200 125 L176 95Z" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>' if variant == 1 else
            '<circle cx="145" cy="115" r="12" fill="url(#gem)"/><circle cx="200" cy="88" r="12" fill="url(#gem)"/><circle cx="255" cy="115" r="12" fill="url(#gem)"/>' if variant == 2 else
            '<path d="M170 90 Q200 55 230 90 Q200 125 170 90Z" fill="url(#gem)" stroke="url(#metal)" stroke-width="7"/>'
        )
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="{title}"><rect width="400" height="400" rx="28" fill="#f5f0e8"/><circle cx="200" cy="185" r="142" fill="#fff" opacity=".48"/>{common}<g>{shape}</g><text x="200" y="350" text-anchor="middle" font-family="Georgia,serif" font-size="17" fill="{dark}">A U R E L I A</text><text x="200" y="372" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" letter-spacing="2" fill="{dark}">{html.escape(category.upper())}</text></svg>'
    return Response(svg, mimetype='image/svg+xml', headers={'Cache-Control': 'public, max-age=86400'})


@app.get('/api/health')
def health():
    return jsonify(ok=True)


@app.get('/api/products')
def list_products():
    q = request.args.get('q', '').strip()
    category = request.args.get('category', '').strip()
    sort = request.args.get('sort', 'featured').strip()
    ids_param = request.args.get('ids', '').strip()

    sql = 'SELECT * FROM products WHERE active = 1'
    args: list = []

    if ids_param:
        try:
            id_list = [int(x) for x in ids_param.split(',') if x.strip()]
        except ValueError:
            return jsonify(error='Invalid product ID filter.'), 400
        if not id_list:
            return jsonify([])
        placeholders = ','.join('?' for _ in id_list)
        sql += f' AND id IN ({placeholders})'
        args.extend(id_list)

    if q:
        sql += ' AND (name LIKE ? OR material LIKE ? OR description LIKE ?)'
        pattern = f'%{q}%'
        args.extend([pattern, pattern, pattern])

    if category and category != 'All':
        sql += ' AND category = ?'
        args.append(category)

    order_by = {
        'price-low': ' ORDER BY price ASC, id ASC',
        'price-high': ' ORDER BY price DESC, id ASC',
        'newest': ' ORDER BY id DESC',
    }.get(sort, ' ORDER BY id ASC')

    rows = get_db().execute(sql + order_by, args).fetchall()
    return jsonify([dict(row) for row in rows])


@app.get('/api/products/<int:pid>')
def get_product(pid: int):
    row = get_db().execute(
        'SELECT * FROM products WHERE id = ? AND active = 1', (pid,)
    ).fetchone()
    if not row:
        return jsonify(error='Product not found.'), 404
    return jsonify(dict(row))


@app.get('/api/me')
def me():
    return jsonify(user=serialize_user(current_user()))


@app.post('/api/register')
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    if not name or '@' not in email or '.' not in email.split('@')[-1] or len(password) < 8:
        return jsonify(error='Enter your name, a valid email, and a password of at least 8 characters.'), 400

    db = get_db()
    try:
        cur = db.execute(
            'INSERT INTO users(name, email, password) VALUES (?, ?, ?)',
            (name, email, generate_password_hash(password)),
        )
        db.commit()
    except sqlite3.IntegrityError:
        return jsonify(error='An account with this email already exists.'), 409

    session['uid'] = cur.lastrowid
    user = current_user()
    return jsonify(ok=True, user=serialize_user(user))


@app.post('/api/login')
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    user = get_db().execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
    if not user or not check_password_hash(user['password'], password):
        return jsonify(error='Incorrect email or password.'), 401

    session['uid'] = user['id']
    return jsonify(ok=True, user=serialize_user(user))


@app.post('/api/logout')
def logout():
    session.clear()
    return jsonify(ok=True)


@app.post('/api/orders')
@login_required
def place_order():
    data = request.get_json(silent=True) or {}
    items = data.get('items') or []
    address = (data.get('address') or '').strip()
    phone = ''.join(ch for ch in (data.get('phone') or '') if ch.isdigit())
    payment = (data.get('payment') or 'COD').strip()

    if not items or len(address) < 8 or len(phone) < 10:
        return jsonify(error='Please provide cart items, a complete delivery address, and a 10-digit phone number.'), 400

    if payment != 'COD':
        return jsonify(error='Online payments are not enabled in this build. Please select Cash on Delivery.'), 400

    db = get_db()
    subtotal = 0
    resolved_items = []

    for item in items:
        try:
            pid = int(item['id'])
            qty = max(1, min(10, int(item['qty'])))
        except (KeyError, TypeError, ValueError):
            return jsonify(error='Invalid item in your bag.'), 400

        product = db.execute(
            'SELECT * FROM products WHERE id = ? AND active = 1', (pid,)
        ).fetchone()
        if not product:
            return jsonify(error='One of the pieces in your bag is no longer available.'), 400
        if product['stock'] < qty:
            return jsonify(error=f"Only {product['stock']} left in stock for {product['name']}."), 400

        subtotal += product['price'] * qty
        resolved_items.append((product, qty))

    shipping_fee = 0 if subtotal >= 2999 else 149
    total = subtotal + shipping_fee

    cur = db.execute(
        '''
        INSERT INTO orders(user_id, subtotal, shipping_fee, total, address, phone, payment)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ''',
        (session['uid'], subtotal, shipping_fee, total, address, phone, payment),
    )
    order_id = cur.lastrowid

    for product, qty in resolved_items:
        db.execute(
            '''
            INSERT INTO order_items(order_id, product_id, name, price, qty)
            VALUES (?, ?, ?, ?, ?)
            ''',
            (order_id, product['id'], product['name'], product['price'], qty),
        )
        db.execute('UPDATE products SET stock = stock - ? WHERE id = ?', (qty, product['id']))

    db.commit()
    return jsonify(ok=True, order_id=order_id, subtotal=subtotal, shipping_fee=shipping_fee, total=total)


@app.get('/api/orders')
@login_required
def my_orders():
    db = get_db()
    orders = db.execute(
        'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', (session['uid'],)
    ).fetchall()
    output = []
    for order in orders:
        entry = dict(order)
        entry['items'] = [
            dict(i)
            for i in db.execute(
                'SELECT name, price, qty FROM order_items WHERE order_id = ?', (order['id'],)
            ).fetchall()
        ]
        output.append(entry)
    return jsonify(output)


@app.post('/api/newsletter')
def newsletter_subscribe():
    data = request.get_json(silent=True) or {}
    email = (data.get('email') or '').strip().lower()
    if '@' not in email or '.' not in email.split('@')[-1]:
        return jsonify(error='Please enter a valid email address.'), 400

    db = get_db()
    try:
        db.execute('INSERT INTO newsletter_subscribers(email) VALUES (?)', (email,))
        db.commit()
    except sqlite3.IntegrityError:
        return jsonify(ok=True, message='You are already subscribed to AURELIA notes.')

    return jsonify(ok=True, message='Thank you — you are on the AURELIA list!')


@app.post('/api/contact')
def submit_contact():
    data = request.get_json(silent=True) or {}
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    message = (data.get('message') or '').strip()

    if not name or '@' not in email or len(message) < 5:
        return jsonify(error='Please enter your name, email, and a short message.'), 400

    db = get_db()
    db.execute(
        'INSERT INTO contact_messages(name, email, message) VALUES (?, ?, ?)',
        (name, email, message),
    )
    db.commit()
    return jsonify(ok=True, message='Thank you! Our concierge team has received your note.')


@app.get('/api/admin/orders')
@admin_required
def admin_orders():
    db = get_db()
    rows = db.execute(
        '''
        SELECT orders.*, users.name AS customer, users.email
        FROM orders
        JOIN users ON users.id = orders.user_id
        ORDER BY orders.id DESC
        '''
    ).fetchall()
    output = []
    for order in rows:
        entry = dict(order)
        entry['items'] = [
            dict(i)
            for i in db.execute(
                'SELECT name, price, qty FROM order_items WHERE order_id = ?', (order['id'],)
            ).fetchall()
        ]
        output.append(entry)
    return jsonify(output)


@app.patch('/api/admin/orders/<int:oid>')
@admin_required
def update_order(oid: int):
    status = ((request.get_json(silent=True) or {}).get('status') or '').strip()
    if status not in ORDER_STATUSES:
        return jsonify(error='Invalid order status.'), 400

    db = get_db()
    cur = db.execute('UPDATE orders SET status = ? WHERE id = ?', (status, oid))
    db.commit()
    if cur.rowcount == 0:
        return jsonify(error='Order not found.'), 404
    return jsonify(ok=True)


@app.post('/api/admin/products')
@admin_required
def add_product():
    payload, err = parse_product_payload(request.get_json(silent=True) or {})
    if err:
        return jsonify(error=err), 400

    db = get_db()
    cur = db.execute(
        '''
        INSERT INTO products(name, category, material, price, compare_price, image, description, stock)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''',
        (
            payload['name'],
            payload['category'],
            payload['material'],
            payload['price'],
            payload['compare_price'],
            payload['image'],
            payload['description'],
            payload['stock'],
        ),
    )
    db.commit()
    return jsonify(ok=True, id=cur.lastrowid)


@app.put('/api/admin/products/<int:pid>')
@admin_required
def edit_product(pid: int):
    payload, err = parse_product_payload(request.get_json(silent=True) or {})
    if err:
        return jsonify(error=err), 400

    db = get_db()
    cur = db.execute(
        '''
        UPDATE products
        SET name = ?, category = ?, material = ?, price = ?, compare_price = ?, image = ?, description = ?, stock = ?
        WHERE id = ? AND active = 1
        ''',
        (
            payload['name'],
            payload['category'],
            payload['material'],
            payload['price'],
            payload['compare_price'],
            payload['image'],
            payload['description'],
            payload['stock'],
            pid,
        ),
    )
    db.commit()
    if cur.rowcount == 0:
        return jsonify(error='Product not found.'), 404
    return jsonify(ok=True)


@app.delete('/api/admin/products/<int:pid>')
@admin_required
def delete_product(pid: int):
    db = get_db()
    cur = db.execute('UPDATE products SET active = 0 WHERE id = ?', (pid,))
    db.commit()
    if cur.rowcount == 0:
        return jsonify(error='Product not found.'), 404
    return jsonify(ok=True)


if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
