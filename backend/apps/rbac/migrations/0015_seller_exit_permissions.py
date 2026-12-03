from django.db import migrations


def grant_exit_permissions(apps, schema_editor):
    db = schema_editor.connection.alias
    permissions = apps.get_model("rbac", "Permission").objects.using(db)
    roles = apps.get_model("rbac", "Role").objects.using(db)
    grants = apps.get_model("rbac", "RolePermission").objects.using(db)
    for code, name, role in (
        ("manage_seller_exit", "Coordinate seller offboarding", "vendor_manager"),
        ("clear_seller_finances", "Clear seller offboarding finances", "analytics_manager"),
    ):
        permission, _ = permissions.get_or_create(codename=code, defaults={"name": name, "module": "accounts"})
        for pk in roles.filter(name=role).values_list("pk", flat=True):
            grants.get_or_create(role_id=pk, permission_id=permission.pk)


class Migration(migrations.Migration):
    dependencies = [("rbac", "0014_account_management_permissions"), ("accounts", "0021_seller_offboarding")]
    operations = [migrations.RunPython(grant_exit_permissions, migrations.RunPython.noop)]
