// Test-only in-memory payment simulator. Never imported by production code.
export function createPaymentSimulator() {
  const orders = new Map(), bills = new Map(), entitlements = new Set();
  return {
    createBill({orderId,customerId,bookIds,amountMinor}) {
      if(!orderId||!customerId||!Array.isArray(bookIds)||!bookIds.length||!Number.isSafeInteger(amountMinor)||amountMinor<=0) throw new Error("INVALID_TEST_ORDER");
      if(orders.has(orderId)) throw new Error("DUPLICATE_TEST_ORDER");
      const billCode="TEST-"+orderId;
      orders.set(orderId,{id:orderId,customerId,bookIds:[...new Set(bookIds)],amountMinor,status:"pending",billCode});
      bills.set(billCode,{orderId,amountMinor,status:"pending"});
      return {success:true,order_id:orderId,bill_code:billCode,payment_url:"http://localhost/test-payment/"+encodeURIComponent(billCode),amount_minor:amountMinor,currency:"MYR",simulated:true};
    },
    setBillStatus(code,status,amountMinor) {
      const bill=bills.get(code); if(!bill) throw new Error("TEST_BILL_NOT_FOUND");
      if(!["pending","success","failed","cancelled"].includes(status)) throw new Error("INVALID_TEST_STATUS");
      bill.status=status; if(amountMinor!==undefined) bill.amountMinor=amountMinor;
    },
    settle(orderId,code) {
      const order=orders.get(orderId), bill=bills.get(code);
      if(!order||!bill||order.billCode!==code||bill.orderId!==orderId) return {paid:false,error:"ORDER_BILL_MISMATCH"};
      if(order.status==="paid") return {paid:true,already_paid:true,order_id:orderId};
      if(order.status!=="pending") return {paid:false,error:"ORDER_NOT_PENDING"};
      if(bill.status!=="success"||bill.amountMinor!==order.amountMinor) return {paid:false,order_id:orderId};
      order.status="paid";
      for(const id of order.bookIds) entitlements.add(order.customerId+":"+id);
      return {paid:true,already_paid:false,order_id:orderId};
    },
    getOrder(id){const order=orders.get(id);return order?structuredClone(order):null;},
    hasEntitlement(customerId,bookId){return entitlements.has(customerId+":"+bookId);},
    get counts(){return {orders:orders.size,bills:bills.size,entitlements:entitlements.size};}
  };
}
