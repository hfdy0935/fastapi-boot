from tortoise import Model, fields


class Order(Model):
    id = fields.IntField(primary_key=True, generated=True)
    user_id = fields.IntField()
    dish_id = fields.IntField()
    quantity = fields.IntField()
    status = fields.CharField(max_length=20, default='created')

    class Meta:
        table = 'order'
