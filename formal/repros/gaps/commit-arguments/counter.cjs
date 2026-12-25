module.exports = function (start) {
  let count = arguments[0];
  return {
    add: () => {
      count++;
    },
    read: () => count,
  };
};
