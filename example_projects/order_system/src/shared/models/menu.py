from tortoise import Model, fields


class Dish(Model):
    id = fields.IntField(primary_key=True, generated=True)
    name = fields.CharField(max_length=50)
    price = fields.IntField()
    stock = fields.IntField()

    class Meta:
        table = 'dish'
