const EPS = 0.01;
export const roundMoney = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const isSettlement = (expense) =>
  !!expense?.isSettlement || expense?.title === "Settle Up";

export const getPersonShare = (expense, uid) => {
  const amt = parseFloat(expense.amount) || 0;
  const splitAmong = expense.splitAmong || [];
  if (!splitAmong.includes(uid)) return 0;

  const type = expense.splitType || "equal";
  const shares = expense.shares || {};

  if (type === "amount") {
    return roundMoney(shares[uid]);
  }
  if (type === "percent") {
    return roundMoney((amt * (parseFloat(shares[uid]) || 0)) / 100);
  }
  return roundMoney(amt / (splitAmong.length || 1));
};

export const getUserNetOnExpense = (expense, uid) => {
  const splitAmong = expense.splitAmong || [];
  if (expense.paidBy === uid) {
    return roundMoney(
      splitAmong
        .filter((id) => id !== uid)
        .reduce((sum, id) => sum + getPersonShare(expense, id), 0)
    );
  }
  if (splitAmong.includes(uid)) return roundMoney(-getPersonShare(expense, uid));
  return 0;
};

export const computeMemberBalances = (members, expenses) => {
  const memberBalances = {};
  members.forEach((m) => {
    memberBalances[m.uid] = 0;
  });

  expenses.forEach((exp) => {
    const payerUid = exp.paidBy;
    const splitAmong = exp.splitAmong || [];
    splitAmong.forEach((splitUid) => {
      if (splitUid === payerUid) return;
      const share = getPersonShare(exp, splitUid);
      if (memberBalances[payerUid] !== undefined) {
        memberBalances[payerUid] = roundMoney(memberBalances[payerUid] + share);
      }
      if (memberBalances[splitUid] !== undefined) {
        memberBalances[splitUid] = roundMoney(memberBalances[splitUid] - share);
      }
    });
  });

  return memberBalances;
};

/**
 * Net vs each other member from shared bills.
 * Positive = they owe you. Negative = you owe them.
 * Sum of these nets equals your Home balance for this group.
 */
export const computePairwiseNets = (myUid, expenses) => {
  const nets = {};
  const bump = (uid, delta) => {
    if (!uid || uid === myUid) return;
    nets[uid] = roundMoney((nets[uid] || 0) + delta);
  };

  (expenses || []).forEach((exp) => {
    const payer = exp.paidBy;
    const splitAmong = exp.splitAmong || [];
    if (payer === myUid) {
      splitAmong.forEach((uid) => {
        if (uid !== myUid) bump(uid, getPersonShare(exp, uid));
      });
    } else if (splitAmong.includes(myUid)) {
      bump(payer, -getPersonShare(exp, myUid));
    }
  });

  return nets;
};

export const getSettleRelation = (otherUid, pairwiseNets) => {
  const net = roundMoney(pairwiseNets?.[otherUid]);
  if (net > EPS) return { type: "owes_you", amount: net };
  if (net < -EPS) return { type: "you_owe", amount: Math.abs(net) };
  return { type: "settled", amount: 0 };
};
