// A late model/permission result must finish its tracker cleanup before a new
// owner may start. Acquiring the lease never starts a camera.
export function createDeviceLease() {
  let owner = null, pending = Promise.resolve();
  return {
    acquire(stop) {
      if (owner) throw new Error('Camera is already leased.');
      let generation = 0;
      const lease = {
        start(task) {
          const token = ++generation;
          const job = pending.then(() => {
            if (owner === lease && token === generation) return task();
          });
          pending = job.catch(() => { });
          return job;
        },
        stop(message) { if (owner === lease) { generation++; stop(message); } },
        release() {
          if (owner !== lease) return;
          try { lease.stop(); } finally { owner = null; }
        },
      };
      owner = lease;
      return lease;
    },
  };
}
