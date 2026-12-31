// Ubah hasil scan menjadi draf yang bisa dicek pengguna sebelum disimpan.
export function toDraftOrders(orders, date, existing) {
    // AI menyingkat judul secara berbeda-beda, jadi nama barang ikut dibandingkan.
    const norm = (text) => String(text ?? "").trim().toLowerCase();
    const same = (order, saved) => {
        if (Number(order.amount) !== Number(saved.amount)) return false;
        const a = norm(order.title);
        const b = norm(saved.title);
        if (a && b && (a.startsWith(b) || b.startsWith(a))) return true;
        const names = new Set((saved.items ?? []).map((item) => norm(item.name)));
        return (order.items ?? []).some((item) => names.has(norm(item.name)));
    };
    return orders.map((order, i) => ({
        id: `order-${i}`,
        checked: !order.skip,
        duplicate: existing.some((saved) => same(order, saved)),
        title: order.title,
        amount: order.amount,
        date: order.date || date,
        category: order.category,
        items: order.items,
    }));
}
