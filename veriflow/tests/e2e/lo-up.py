# Active l'interface de boucle locale dans un espace de noms réseau vide (unshare -rn) :
# aucun accès extérieur, mais Playwright peut piloter Electron via 127.0.0.1.
import fcntl, socket, struct
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
ifr = struct.pack('16sH', b'lo', 0)
flags = struct.unpack('16sH', fcntl.ioctl(s, 0x8913, ifr))[1]
fcntl.ioctl(s, 0x8914, struct.pack('16sH', b'lo', flags | 1))
