'use strict';

module.exports = throat;

function throat(size, fn) {
  if (typeof size !== 'number' || size < 1) {
    throw new TypeError('Expected `size` to be a number >= 1');
  }

  var queue = [];
  var pending = 0;

  function runNext() {
    if (pending >= size || queue.length === 0) {
      return;
    }

    pending += 1;
    var task = queue.shift();

    Promise.resolve()
      .then(task.fn)
      .then(
        function (value) {
          pending -= 1;
          task.resolve(value);
          runNext();
        },
        function (error) {
          pending -= 1;
          task.reject(error);
          runNext();
        },
      );
  }

  function limiter(taskFn) {
    return new Promise(function (resolve, reject) {
      queue.push({ fn: taskFn, resolve: resolve, reject: reject });
      runNext();
    });
  }

  if (typeof fn === 'function') {
    return function () {
      var args = arguments;
      var ctx = this;
      return limiter(function () {
        return fn.apply(ctx, args);
      });
    };
  }

  return limiter;
}
