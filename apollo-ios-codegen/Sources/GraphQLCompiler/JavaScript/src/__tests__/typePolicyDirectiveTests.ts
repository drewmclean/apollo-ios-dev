import {
  GraphQLError,
  type GraphQLNamedType,
  type GraphQLSchema,
  Source,
} from "graphql";
import { loadSchemaFromSources } from "..";

type ObjectWithMeta = GraphQLNamedType & {
  _apolloKeyFields: string[];
  _apolloUniqueKeyGroup?: string;
};

function loadSchema(schemaSDL: string): GraphQLSchema {
  return loadSchemaFromSources([
    new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
  ]);
}

describe("given SDL without typePolicy", () => {
  const schemaSDL: string = `
  type Query {
    allRectangles: [Rectangle!]
  }

  interface Shape {
    surface: Int!
  }

  type Rectangle {
    width: Int!
    height: Int!
  }
  `;

  it("should set empty _apolloKeyFields property", () => {
    const schema: GraphQLSchema = loadSchemaFromSources([
      new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
    ]);

    const type = schema.getTypeMap()["Rectangle"] as ObjectWithMeta;
    expect(type._apolloKeyFields).toHaveLength(0);

    const iface = schema.getTypeMap()["Shape"] as ObjectWithMeta;
    expect(iface._apolloKeyFields).toHaveLength(0);
  });
});

describe("given SDL with valid typePolicy", () => {
  describe("on object", () => {
    const schemaSDL: string = `
    type Query {
      allRectangles: [Rectangle!]
    }

    type Rectangle @typePolicy(keyFields: "width height") {
      width: Int!
      height: Int!
    }
    `;

    it("should set _apolloKeyFields property", () => {
      const schema: GraphQLSchema = loadSchemaFromSources([
        new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
      ]);

      const type = schema.getTypeMap()["Rectangle"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toHaveLength(2);
      expect(type._apolloKeyFields).toContain("width");
      expect(type._apolloKeyFields).toContain("height");
    });
  });

  describe("on interface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id") {
      id: ID!
    }

    interface Domesticated {
      owner: String
    }

    type Dog implements Animal & Domesticated {
      id: ID!
      species: String!
      owner: String
    }
    `;

    it("should set _apolloKeyFields property", () => {
      const schema: GraphQLSchema = loadSchemaFromSources([
        new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
      ]);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toHaveLength(1);
      expect(type._apolloKeyFields).toContain("id");

      const iface = schema.getTypeMap()["Animal"] as ObjectWithMeta;
      expect(iface._apolloKeyFields).toHaveLength(1);
      expect(iface._apolloKeyFields).toContain("id");
    });

    it("should not set _apolloUniqueKeyGroup property", () => {
      const schema: GraphQLSchema = loadSchema(schemaSDL);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloUniqueKeyGroup).toBeUndefined();

      const iface = schema.getTypeMap()["Animal"] as ObjectWithMeta;
      expect(iface._apolloUniqueKeyGroup).toBeUndefined();
    });
  });

  describe("on interface with keyByInterface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    type Dog implements Animal {
      id: ID!
      species: String!
    }
    `;

    it("should set _apolloUniqueKeyGroup property to the interface name", () => {
      const schema: GraphQLSchema = loadSchema(schemaSDL);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toEqual(["id"]);
      expect(type._apolloUniqueKeyGroup).toBe("Animal");

      const iface = schema.getTypeMap()["Animal"] as ObjectWithMeta;
      expect(iface._apolloKeyFields).toEqual(["id"]);
      expect(iface._apolloUniqueKeyGroup).toBe("Animal");
    });
  });

  describe("on interface with keyByInterface false", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id", keyByInterface: false) {
      id: ID!
    }

    type Dog implements Animal @typePolicy(keyFields: "id") {
      id: ID!
      species: String!
    }
    `;

    it("should not set _apolloUniqueKeyGroup property", () => {
      const schema: GraphQLSchema = loadSchema(schemaSDL);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toEqual(["id"]);
      expect(type._apolloUniqueKeyGroup).toBeUndefined();
    });
  });

  describe("on interface extension with keyByInterface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal {
      id: ID!
    }

    type Dog implements Animal {
      id: ID!
      species: String!
    }

    extend interface Animal @typePolicy(keyFields: "id", keyByInterface: true)
    `;

    it("should set _apolloUniqueKeyGroup property to the interface name", () => {
      const schema: GraphQLSchema = loadSchema(schemaSDL);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloUniqueKeyGroup).toBe("Animal");
    });
  });

  describe("on interface with keyByInterface inherited through another interface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Node @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    interface Animal implements Node {
      id: ID!
    }

    type Dog implements Animal & Node {
      id: ID!
      species: String!
    }
    `;

    it("should set _apolloUniqueKeyGroup property to the declaring interface name", () => {
      const schema: GraphQLSchema = loadSchema(schemaSDL);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloUniqueKeyGroup).toBe("Node");

      const iface = schema.getTypeMap()["Animal"] as ObjectWithMeta;
      expect(iface._apolloUniqueKeyGroup).toBe("Node");
    });
  });

  describe("on multiple interfaces", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id") {
      id: ID!
    }

    interface Domesticated @typePolicy(keyFields: "id") {
      id: ID!
      owner: String
    }

    type Dog implements Animal & Domesticated {
      id: ID!
      species: String!
      owner: String
    }
    `;

    it("should set _apolloKeyFields property", () => {
      const schema: GraphQLSchema = loadSchemaFromSources([
        new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
      ]);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toHaveLength(1);
      expect(type._apolloKeyFields).toContain("id");
    });
  });

  describe("on interface and object", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id") {
      id: ID!
    }

    type Dog implements Animal @typePolicy(keyFields: "id") {
      id: ID!
      species: String!
      owner: String
    }
    `;

    it("should set _apolloKeyFields property", () => {
      const schema: GraphQLSchema = loadSchemaFromSources([
        new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
      ]);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toHaveLength(1);
      expect(type._apolloKeyFields).toContain("id");
    });
  });

  describe("on object extension", () => {
    const schemaSDL: string = `
    type Query {
      allCircles: [Circle!]
    }

    type Circle {
      radius: Int!
    }

    extend type Circle @typePolicy(keyFields: "radius")
    `;

    it("should set _apolloKeyFields property", () => {
      const schema: GraphQLSchema = loadSchemaFromSources([
        new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
      ]);

      const type = schema.getTypeMap()["Circle"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toHaveLength(1);
      expect(type._apolloKeyFields).toContain("radius");
    });
  });

  describe("on interface extension", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal {
      id: ID!
    }

    type Dog implements Animal {
      id: ID!
      species: String!
    }

    extend interface Animal @typePolicy(keyFields: "id")
    `;

    it("should set _apolloKeyFields property", () => {
      const schema: GraphQLSchema = loadSchemaFromSources([
        new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
      ]);

      const type = schema.getTypeMap()["Dog"] as ObjectWithMeta;
      expect(type._apolloKeyFields).toHaveLength(1);
      expect(type._apolloKeyFields).toContain("id");
    });
  });
});

describe("given SDL with invalid typePolicy", () => {
  describe("with malformed keyFields", () => {
    const schemaSDL: string = `
    type Query {
      allRectangles: [Rectangle!]
    }

    type Rectangle @typePolicy(keyFields: " width") {
      width: Int!
      height: Int!
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with missing field on object", () => {
    const schemaSDL: string = `
    type Query {
      allRectangles: [Rectangle!]
    }

    type Rectangle @typePolicy(keyFields: "radius") {
      width: Int!
      height: Int!
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with non-scalar field on object", () => {
    const schemaSDL: string = `
    type Query {
      allRectangles: [Rectangle!]
    }

    type Size {
      width: Int!
      height: Int!
    }

    type Rectangle @typePolicy(keyFields: "size") {
      size: Size!
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with nullable field", () => {
    const schemaSDL: string = `
    type Query {
      allRectangles: [Rectangle!]
    }

    type Rectangle @typePolicy(keyFields: "width height") {
      width: Int!
      height: Int
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with missing field on interface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id") {
      species: String!
    }

    type Dog implements Animal {
      id: ID!
      species: String!
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with missing field on object extension", () => {
    const schemaSDL: string = `
    type Query {
      allCircles: [Circle!]
    }

    type Circle {
      radius: Int!
    }

    extend type Circle @typePolicy(keyFields: "width")
    `;
    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with missing field on interface extension", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal {
      species: String!
    }

    type Dog implements Animal {
      id: ID!
      species: String!
    }

    extend interface Animal @typePolicy(keyFields: "id")
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with conflicting interfaces", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id") {
      id: ID!
    }

    interface Domesticated @typePolicy(keyFields: "id owner") {
      id: ID!
      owner: String
    }

    type Dog implements Animal & Domesticated {
      id: ID!
      species: String!
      owner: String
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });

  describe("with keyByInterface on object", () => {
    const schemaSDL: string = `
    type Query {
      allRectangles: [Rectangle!]
    }

    type Rectangle @typePolicy(keyFields: "width", keyByInterface: true) {
      width: Int!
    }
    `;

    it("should throw", () => {
      expect(() => loadSchema(schemaSDL)).toThrow(
        'The "keyByInterface" argument of @typePolicy is only valid on an interface, but was used on object "Rectangle".'
      );
    });
  });

  describe("with keyByInterface on object implementing an interface with keyByInterface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    type Dog implements Animal @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }
    `;

    it("should throw", () => {
      expect(() => loadSchema(schemaSDL)).toThrow(
        'The "keyByInterface" argument of @typePolicy is only valid on an interface, but was used on object "Dog".'
      );
    });
  });

  describe("with interfaces with keyByInterface conflicting on key group", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    interface Domesticated @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    type Dog implements Animal & Domesticated {
      id: ID!
    }
    `;

    it("should throw", () => {
      expect(() => loadSchema(schemaSDL)).toThrow(
        'Type "Dog" inherits conflicting @typePolicy directives from interfaces "Animal" and "Domesticated".'
      );
    });
  });

  describe("with interfaces conflicting on keyByInterface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    interface Domesticated @typePolicy(keyFields: "id") {
      id: ID!
    }

    type Dog implements Animal & Domesticated {
      id: ID!
    }
    `;

    it("should throw", () => {
      expect(() => loadSchema(schemaSDL)).toThrow(
        'Type "Dog" inherits conflicting @typePolicy directives from interfaces "Animal" and "Domesticated".'
      );
    });
  });

  describe("with policy on type and keyByInterface on interface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    type Dog implements Animal @typePolicy(keyFields: "id") {
      id: ID!
    }
    `;

    it("should throw", () => {
      expect(() => loadSchema(schemaSDL)).toThrow(
        'Type "Dog" has a @typePolicy directive which conflicts with the @typePolicy directive on interface "Animal".'
      );
    });
  });

  describe("with keyByInterface on interface implementing an interface with keyByInterface", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Node @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    interface Animal implements Node @typePolicy(keyFields: "id", keyByInterface: true) {
      id: ID!
    }

    type Dog implements Animal & Node {
      id: ID!
    }
    `;

    it("should throw", () => {
      expect(() => loadSchema(schemaSDL)).toThrow(
        'Type "Animal" has a @typePolicy directive which conflicts with the @typePolicy directive on interface "Node".'
      );
    });
  });

  describe("with policy on both interface and type", () => {
    const schemaSDL: string = `
    type Query {
      allAnimals: [Animal!]
    }

    interface Animal @typePolicy(keyFields: "id") {
      id: ID!
    }

    type Dog implements Animal @typePolicy(keyFields: "id owner") {
      id: ID!
      species: String!
      owner: String
    }
    `;

    it("should throw", () => {
      expect(() =>
        loadSchemaFromSources([
          new Source(schemaSDL, "Test Schema", { line: 1, column: 1 }),
        ])
      ).toThrow(GraphQLError);
    });
  });
});
