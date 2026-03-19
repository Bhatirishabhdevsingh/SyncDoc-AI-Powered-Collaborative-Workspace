export const prismaMock = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn()
  },
  refreshToken: {
    create: jest.fn(),
    findUnique: jest.fn(),
    deleteMany: jest.fn()
  },
  documentUser: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn()
  },
  document: {
    findMany: jest.fn(),
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn()
  },
  message: {
    findMany: jest.fn(),
    create: jest.fn()
  }
};

export const ioEmitMock = jest.fn();

export function resetPrismaMock() {
  for (const group of Object.values(prismaMock)) {
    for (const fn of Object.values(group)) {
      fn.mockReset();
    }
  }
  ioEmitMock.mockReset();
}

