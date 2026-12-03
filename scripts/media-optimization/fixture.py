from pathlib import Path
from django.conf import settings
from django.core.files.base import ContentFile
from apps.accounts.models import User, Seller
from apps.products.models import Product, ProductImage, Category
from apps.content.models import Banner
from apps.inventory.models import Stock, Warehouse

assert settings.DATABASES["default"]["NAME"] == "media_bench"
assert (
    settings.DEBUG
    and settings.EMAIL_HOST == "mailpit"
    and not Product.objects.exists()
    and not Seller.objects.exists()
)


def file(name):
    return ContentFile(Path("/tmp/media-" + name).read_bytes(), name=name)


u = User.objects.create_user(email="artist@example.invalid", email_verified=True, is_seller=True)
s = Seller.objects.create(
    user=u,
    store_name="Acer studio",
    status="approved",
    logo=file("mark.png"),
    banner=file("acer.jpg"),
)
c = Category.objects.create(name="Botanical prints", image=file("mark.png"))
p = Product.objects.create(
    name="Red acer photograph",
    category=c,
    seller=u,
    sku="ACER",
    price=100,
    status="approved",
    is_active=True,
    is_featured=True,
)
ProductImage.objects.create(product=p, image=file("acer.jpg"), is_main=True)
ProductImage.objects.create(product=p, image=file("mark.png"))
Stock.objects.create(
    product=p, warehouse=Warehouse.objects.create(name="Studio", code="S"), quantity=20
)
for placement in Banner.PlacementChoices.values:
    Banner.objects.create(
        title="Acer studio " + placement,
        image=file("acer.jpg"),
        mobile_image=file("mark.png"),
        status="published",
        placement=placement,
    )
