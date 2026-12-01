const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')

const PATCHED = Symbol.for('trama.winSymlinkPatch')

function junctionTarget(target, linkPath) {
  return path.resolve(path.dirname(linkPath), target)
}

function shouldFallback(error, type) {
  return process.platform === 'win32' && error?.code === 'EPERM' && type !== 'file'
}

if (!fsp.symlink[PATCHED]) {
  const original = fsp.symlink
  const patched = async function symlink(target, linkPath, type) {
    try {
      return await original.call(this, target, linkPath, type)
    } catch (error) {
      if (shouldFallback(error, type)) {
        return original.call(this, junctionTarget(target, linkPath), linkPath, 'junction')
      }
      throw error
    }
  }
  patched[PATCHED] = true
  fsp.symlink = patched
}

if (!fs.symlink[PATCHED]) {
  const original = fs.symlink
  const patched = function symlink(target, linkPath, type, callback) {
    const done = typeof type === 'function' ? type : callback
    const linkType = typeof type === 'function' ? undefined : type

    if (!done) {
      try {
        return original.call(fs, target, linkPath, linkType)
      } catch (error) {
        if (shouldFallback(error, linkType)) {
          return original.call(fs, junctionTarget(target, linkPath), linkPath, 'junction')
        }
        throw error
      }
    }

    return original.call(fs, target, linkPath, linkType, (error) => {
      if (!error) {
        done(null)
        return
      }
      if (!shouldFallback(error, linkType)) {
        done(error)
        return
      }
      original.call(fs, junctionTarget(target, linkPath), linkPath, 'junction', done)
    })
  }
  patched[PATCHED] = true
  fs.symlink = patched
}

if (!fs.symlinkSync[PATCHED]) {
  const original = fs.symlinkSync
  const patched = function symlinkSync(target, linkPath, type) {
    try {
      return original.call(fs, target, linkPath, type)
    } catch (error) {
      if (shouldFallback(error, type)) {
        return original.call(fs, junctionTarget(target, linkPath), linkPath, 'junction')
      }
      throw error
    }
  }
  patched[PATCHED] = true
  fs.symlinkSync = patched
}
