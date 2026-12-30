from tortoise import Model, fields


class User(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=20)
    phone = fields.CharField(max_length=20)

    class Meta:
        table = 'user'
