export const permissions = {
  teacher: {
    viewAnnouncements: true,
    createAnnouncements: true,
    editAnnouncements: true,
    deleteAnnouncements: true,
    viewRoster: true,
    createStudent: true,
    editStudent: true,
    deleteStudent: true,
    uploadRoster: true
  },

  guardian: {
    viewAnnouncements: true,
    createAnnouncements: false,
    editAnnouncements: false,
    deleteAnnouncements: false,
    viewRoster: false,
    createStudent: false,
    editStudent: false,
    deleteStudent: false,
    uploadRoster: false
  }
};

export function getRolePermissions(role) {
  if (!role || !permissions[role]) {
    return permissions.guardian; // Default restrict to guardian read-only permissions if undefined
  }
  return permissions[role];
}
