# Fotos de la casa → img/fotos/ en AVIF, WebP y JPG a 800 y 1600 px de ancho (encargo), NUNCA ampliadas: si el original
# es más estrecho, el ancho mayor es el del original. Escribe img/fotos/fotos.json (lo lee construir.mjs) y img/og.jpg.
#   python -I -X utf8 scripts/fotos.py          (AVIF con ffmpeg/libaom; WebP y JPG con PIL)
# De qué apartamento es cada foto: el que dice SU web (cada foto sale bajo el nombre de su apartamento en las páginas
# «Aptos. La Laguna» y «Aptos. La Casina», ref/raw/pages.json). La estancia, por lo que se ve en la foto.
# Regla dura del encargo: nada de carteles de bonos, precios, logos de pago ni caras de menores. Paisajes Foto_* (autoría
# por confirmar): no se usan.
import json, shutil, subprocess, tempfile, time
from pathlib import Path
from PIL import Image, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
ORIG = RAIZ / 'ref/origen/web'
DEST = RAIZ / 'img/fotos'
DEST.mkdir(parents=True, exist_ok=True)
FFMPEG = shutil.which('ffmpeg')

# nombre, fichero, apartamento (o grupo), estancia, alt
F = [
    # ---- las dos casas, el jardín y el jacuzzi
    ('casa-laguna', 'Exterior-La-Laguna-primavera.jpeg', 'casas', 'fuera', 'La casa de La Laguna en primavera: planta baja de piedra, corredor de madera en el piso de arriba, el jardín con mesas de merendero y la montaña de roca detrás'),
    ('casa-fontan', 'Exterior-La-Casina-del-Fontan-primavera.jpeg', 'casas', 'fuera', 'La Casina del Fontán: casa de piedra con el piso de arriba pintado de rojo, el rótulo de los apartamentos y su escalera exterior, con el valle y las montañas al fondo'),
    ('casa-laguna-nieve', 'Exterior-La-Laguna-Somiedo-con-nieve.jpeg', 'casas', 'fuera', 'La casa de La Laguna con el jardín nevado y la montaña blanca detrás'),
    ('patio', 'Patio.jpeg', 'casas', 'fuera', 'El jardín de La Laguna: césped, mesas de madera y el corredor de la casa'),
    ('jacuzzi-pareja', 'Jacuzzi-pareja-invierno.jpeg', 'jacuzzi', 'fuera', 'Una pareja en el jacuzzi exterior, humeante, con el jardín nevado y las montañas al sol'),
    ('jacuzzi-nieve', 'jacuzzi-con-nieve.jpeg', 'jacuzzi', 'fuera', 'El jacuzzi de madera cubierto de nieve en el jardín, con el valle blanco detrás'),
    ('jacuzzi-fontan', 'Jacuzzi_CasinaDelFontan.jpeg', 'jacuzzi', 'fuera', 'El jacuzzi redondo de madera de La Casina del Fontán, con vapor, en un día de nieve'),
    ('jacuzzi-verano', 'Jacuzzi-La-Laguna-Somiedo-e1701944621220.jpg', 'jacuzzi', 'fuera', 'El jacuzzi de La Laguna en el jardín, con el pico al fondo y el cielo azul'),
    # ---- extras
    ('desayuno', 'Desayuno-Laguna-Somiedo-scaled.jpg', 'extras', 'extras', 'El desayuno campero servido en una mesa de mantel de cuadros: zumo de naranja, leche, fruta y bizcocho'),
    ('cesta-desayuno', 'Cesta-desayuno.jpeg', 'extras', 'extras', 'La cesta del desayuno delante de la chimenea encendida: zumo, café, leche, mermelada y bizcocho'),
    ('pack-romantico', 'Pack-romantico.jpeg', 'extras', 'extras', 'Una cama con un corazón de pétalos de rosa y una caja de bombones'),
    ('pack-cumple', 'Pack_cumpleanos.jpeg', 'extras', 'extras', 'Globos de cumpleaños, un corazón y una tarjeta de felicitación sobre la cama'),
    ('cesta-lena', 'Cesta-lena.jpeg', 'extras', 'extras', 'Una cesta de mimbre llena de leños'),
    ('chimenea', 'Chimenea-La-Laguna.jpeg', 'extras', 'extras', 'La chimenea de leña encendida delante de una pared de piedra'),
    # ---- La Laguna (apartamento)
    ('laguna-salon', 'La-Laguna_DSF0658-scaled.jpg', 'laguna', 'salon', 'Salón de La Laguna: pared de piedra, chimenea de leña, sofá y la ventana'),
    ('laguna-salon-2', 'La-Laguna_DSF0652-scaled.jpg', 'laguna', 'salon', 'El sofá de La Laguna junto a la pared de piedra'),
    ('laguna-cocina', 'La-Laguna_DSF0654-scaled.jpg', 'laguna', 'cocina', 'La cocina de La Laguna, con el reloj de pared y la vitrocerámica'),
    ('laguna-dormitorio', 'La-Laguna_DSF0636-scaled.jpg', 'laguna', 'dormitorio', 'Dormitorio de La Laguna: cama de 135 con cabecero blanco y pared de piedra'),
    ('laguna-dormitorio-2', 'La-Laguna_DSF0641-scaled.jpg', 'laguna', 'dormitorio', 'La cama de La Laguna, con la puerta del baño al lado'),
    ('laguna-bano', 'La-Laguna_DSF0637-scaled.jpg', 'laguna', 'bano', 'Baño de La Laguna, con lavabo y pared de piedra'),
    ('laguna-detalle', 'La-Laguna-DSCF0302-scaled.jpg', 'laguna', 'detalle', 'Los jabones Rituals junto a una planta en la ventana de piedra'),
    # ---- El Forno
    ('forno-comedor', 'El-Forno_DSF0743-scaled.jpg', 'forno', 'salon', 'La mesa de El Forno puesta delante del horno de piedra con su puerta de madera'),
    ('forno-salon', 'El-Forno_DSF0750-scaled.jpg', 'forno', 'salon', 'Cocina y salón de El Forno: mesa redonda, televisión y el horno antiguo al fondo'),
    ('forno-salon-2', 'El-Forno_DSF0757-scaled.jpg', 'forno', 'salon', 'El sofá de El Forno bajo el reloj de pared'),
    ('forno-salon-3', 'El-Forno_DSF0735-scaled.jpg', 'forno', 'salon', 'Rincón del salón de El Forno con mueble de ratán y lámpara'),
    ('forno-cocina', 'El-Forno_DSF0765-scaled.jpg', 'forno', 'cocina', 'La cocina de El Forno, con la puerta de madera del horno de piedra al lado'),
    ('forno-cocina-2', 'El-Forno_DSF0671-scaled.jpg', 'forno', 'cocina', 'Cocina y mesa de El Forno con el horno de piedra'),
    ('forno-dormitorio', 'El-Forno_DSF0679-scaled.jpg', 'forno', 'dormitorio', 'Dormitorio de El Forno: cama de 135 con cabecero de forja y techo de vigas de madera'),
    ('forno-dormitorio-2', 'El-Forno_DSF0774-scaled.jpg', 'forno', 'dormitorio', 'La cama de El Forno con un perchero de madera al lado'),
    ('forno-bano', 'El-Forno_DSF0684-scaled.jpg', 'forno', 'bano', 'El baño de El Forno, con bañera y ventana de madera'),
    ('forno-detalle', 'El-Forno_DSF0723-scaled.jpg', 'forno', 'detalle', 'Los jabones Rituals en la repisa de la ventana'),
    # ---- El Bogadeiro
    ('bogadeiro-salon', 'El-Bogadeiro_DSF0618-scaled.jpg', 'bogadeiro', 'salon', 'Salón de El Bogadeiro: sofá gris, barra con taburetes, chimenea de leña y pared de piedra'),
    ('bogadeiro-salon-2', 'El-Bogadeiro_DSF0563-scaled.jpg', 'bogadeiro', 'salon', 'El salón de El Bogadeiro con techo de madera y la chimenea en la esquina'),
    ('bogadeiro-ventana', 'El-Bogadeiro_DSF0593-scaled.jpg', 'bogadeiro', 'salon', 'Mesa para dos junto a la ventana abierta de El Bogadeiro, con el prado y la montaña fuera'),
    ('bogadeiro-cocina', 'El-Bogadeiro_DSF0581-scaled.jpg', 'bogadeiro', 'cocina', 'La cocina de El Bogadeiro, de madera, con microondas y reloj'),
    ('bogadeiro-cocina-2', 'El-Bogadeiro_DSF0608-scaled.jpg', 'bogadeiro', 'cocina', 'La cocina y la entrada de El Bogadeiro, con techo de madera'),
    ('bogadeiro-dormitorio', 'El-Bogadeiro_DSF0578-scaled.jpg', 'bogadeiro', 'dormitorio', 'La cama de El Bogadeiro, con cabecero blanco acolchado y pared de piedra'),
    ('bogadeiro-dormitorio-2', 'El-Bogadeiro-DSCF0296-scaled.jpg', 'bogadeiro', 'dormitorio', 'Detalle de la cama de El Bogadeiro con cojines negros y blancos'),
    ('bogadeiro-bano', 'El-Bogadeiro_DSF0559-scaled.jpg', 'bogadeiro', 'bano', 'Baño de El Bogadeiro, con ducha de mampara y papel pintado de hojas'),
    ('bogadeiro-detalle', 'El-Bogadeiro_DSF0602-scaled.jpg', 'bogadeiro', 'detalle', 'La ventana de madera de El Bogadeiro abierta al prado y a la montaña'),
    # ---- La Rueda
    ('rueda-salon', 'La-Rueda_DSF0804-scaled.jpg', 'rueda', 'salon', 'Salón de La Rueda: sofá con cojines mostaza, chimenea de leña y pared de piedra'),
    ('rueda-salon-2', 'La-Rueda_DSF0790-scaled.jpg', 'rueda', 'salon', 'Estudio diáfano de La Rueda: chimenea, butaca, mesa redonda y dos ventanas'),
    ('rueda-cocina', 'La-Rueda_DSF0814-scaled.jpg', 'rueda', 'cocina', 'La cocina de La Rueda bajo la pared de piedra'),
    ('rueda-dormitorio', 'La-Rueda_DSF0807-scaled.jpg', 'rueda', 'dormitorio', 'La cama de La Rueda con techo de vigas y la puerta del baño al fondo'),
    ('rueda-dormitorio-2', 'La-Rueda_DSF0802-scaled.jpg', 'rueda', 'dormitorio', 'La cama de La Rueda junto a la pared de piedra'),
    ('rueda-bano', 'La-Rueda_DSF0811-scaled.jpg', 'rueda', 'bano', 'El baño de La Rueda, con ducha, espejo redondo y papel de flores azules'),
    # ---- La Toya
    ('toya-salon', 'APARTAMENTOS-FONTAN00144.jpg', 'toya', 'salon', 'La Toya: la mesa de madera bajo la escalera que sube a la planta de arriba'),
    ('toya-comedor', 'APARTAMENTOS-FONTAN00160.jpg', 'toya', 'salon', 'La mesa de La Toya con un frutero y un reloj dorado en la pared'),
    ('toya-dormitorio', 'APARTAMENTOS-FONTAN00150-scaled.jpg', 'toya', 'dormitorio', 'Dormitorio abuhardillado de La Toya, con vigas de madera y cama de forja'),
    ('toya-dormitorio-2', 'APARTAMENTOS-FONTAN00141.jpg', 'toya', 'dormitorio', 'Cama de forja de La Toya con toallas enrolladas y pared de piedra'),
    ('toya-detalle', 'APARTAMENTOS-FONTAN00156.jpg', 'toya', 'detalle', 'Toallas enrolladas con un lazo sobre la cama de La Toya'),
    # ---- El Regueiro
    ('regueiro-dormitorio', 'El-Regeiro.jpg', 'regueiro', 'dormitorio', 'Dormitorio de El Regueiro: cama de forja, lámpara de alambre y pared de piedra'),
    ('regueiro-dormitorio-2', 'El-Regeiro1.jpg', 'regueiro', 'dormitorio', 'La cama de El Regueiro vista de lado, con el sillón al fondo'),
    ('regueiro-salon', 'APARTAMENTOS-FONTAN00222.jpg', 'regueiro', 'salon', 'Rincón de El Regueiro con un sillón negro bajo la pared de piedra'),
    ('regueiro-bano', 'APARTAMENTOS-FONTAN00241.jpg', 'regueiro', 'bano', 'Baño de El Regueiro, con ducha y lavabo de pie'),
    ('regueiro-cocina', 'APARTAMENTOS-FONTAN00218.jpg', 'regueiro', 'cocina', 'La cafetera de cápsulas de El Regueiro con su torre de cápsulas'),
    ('regueiro-detalle', 'APARTAMENTOS-FONTAN00234.jpg', 'regueiro', 'detalle', 'El dormitorio de El Regueiro reflejado en un espejo de sol dorado'),
    # ---- El Cabano
    ('cabano-dormitorio', 'APARTAMENTOS-FONTAN00101.jpg', 'cabano', 'dormitorio', 'La cama de El Cabano bajo la pared de piedra y la ventana pequeña'),
    ('cabano-dormitorio-2', 'APARTAMENTOS-FONTAN00111.jpg', 'cabano', 'dormitorio', 'Detalle de la cama de El Cabano con cojines de punto'),
    ('cabano-cocina', 'APARTAMENTOS-FONTAN00120.jpg', 'cabano', 'cocina', 'La cocina de El Cabano entre paredes de piedra y techo de vigas'),
    ('cabano-detalle', 'APARTAMENTOS-FONTAN00106-1.jpg', 'cabano', 'detalle', 'Una alacena de madera con tarros, tostador y exprimidor'),
    ('cabano-detalle-2', 'APARTAMENTOS-FONTAN00110.jpg', 'cabano', 'detalle', 'Toallas enrolladas con lazo sobre la colcha de El Cabano'),
    # ---- La Plata
    ('plata-salon', 'APARTAMENTOS-FONTAN00038.jpg', 'plata', 'salon', 'La Plata: salón a doble altura con vigas, escalera de madera y la galería de arriba'),
    ('plata-dormitorio', 'APARTAMENTOS-FONTAN00042.jpg', 'plata', 'dormitorio', 'Dormitorio de La Plata con cama de madera y pared de piedra'),
    ('plata-dormitorio-2', 'APARTAMENTOS-FONTAN00058-1.jpg', 'plata', 'dormitorio', 'El otro dormitorio de La Plata, bajo la pared de piedra'),
    ('plata-detalle', 'APARTAMENTOS-FONTAN00088.jpg', 'plata', 'detalle', 'Un aparador de madera con flores secas bajo la ventana de La Plata'),
]
ANCHOS = [800, 1600]
salida = []
tmp = Path(tempfile.mkdtemp())
for nombre, fichero, apto, estancia, alt in F:
    im = ImageOps.exif_transpose(Image.open(ORIG / fichero)).convert('RGB')
    w, h = im.size
    anchos = sorted({min(a, w) for a in ANCHOS})
    for a in anchos:
        r = im if a == w else im.resize((a, round(h * a / w)), Image.LANCZOS)
        base = DEST / f'{nombre}-{a}'
        if not base.with_suffix('.jpg').exists():
            r.save(base.with_suffix('.jpg'), quality=80, optimize=True, progressive=True)
        if not base.with_suffix('.webp').exists():
            r.save(base.with_suffix('.webp'), quality=78, method=6)
        if FFMPEG and not base.with_suffix('.avif').exists():
            png = tmp / 'x.png'
            r.save(png)
            # libaom a veces no consigue memoria con el PC cargado: se reintenta y, si no, esa foto va sin AVIF
            for intento in range(3):
                hecho = subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-threads', '2', '-i', str(png), '-c:v', 'libaom-av1', '-still-picture', '1',
                                        '-crf', '32', '-cpu-used', '6', '-pix_fmt', 'yuv420p', str(base.with_suffix('.avif'))]).returncode == 0
                if hecho:
                    break
                time.sleep(2)
    salida.append({'nombre': nombre, 'origen': fichero, 'apto': apto, 'estancia': estancia, 'alt': alt, 'ancho': w, 'alto': h,
                   'anchos': anchos, 'avif': all((DEST / f'{nombre}-{a}.avif').exists() for a in anchos)})
    print(nombre.ljust(24), w, h, anchos)
(DEST / 'fotos.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
# og:image 1200×630: la fachada de La Laguna (recorte centrado en la casa)
im = Image.open(ORIG / 'Exterior-La-Laguna-primavera.jpeg').convert('RGB')
w, h = im.size
ch = round(w * 630 / 1200)
y = round(h * 0.42 - ch / 2)
im.crop((0, max(0, y), w, max(0, y) + ch)).resize((1200, 630), Image.LANCZOS).save(RAIZ / 'img/og.jpg', quality=82, optimize=True)
shutil.rmtree(tmp, ignore_errors=True)
print('→ img/fotos/ (%d fotos), img/fotos/fotos.json, img/og.jpg' % len(salida))
