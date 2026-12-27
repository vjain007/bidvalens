"""Display rupees with Indian digit grouping."""


def rupees(n: int) -> str:
    digits = str(abs(n))
    head, tail = digits[:-3], digits[-3:]
    groups = []
    while head:
        groups.insert(0, head[-2:])
        head = head[:-2]
    return ("-" if n < 0 else "") + "₹" + ",".join([*groups, tail])
