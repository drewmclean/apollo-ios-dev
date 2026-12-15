/// Represents an `interface` type in a generated GraphQL schema.
///
/// Each `interface` defined in the GraphQL schema will have an instance of ``Interface`` generated.
///
/// # See Also
/// [GraphQLSpec - Interfaces](https://spec.graphql.org/draft/#sec-Interfaces)
public struct Interface: Hashable, Sendable {
  /// The name of the ``Interface`` in the GraphQL schema.
  public let name: String
  
  /// A list of fields used to uniquely identify an instance of an object implementing this interface.
  ///
  /// This is set by adding a `@typePolicy` directive to the schema.
  public let keyFields: [String]?

  /// The group the cache keys of objects keyed by this interface's ``keyFields`` are prefixed
  /// with, in place of the object's typename.
  ///
  /// This is set by a `@typePolicy` directive with `keyByInterface: true` on this interface, or on
  /// an interface it implements.
  public let uniqueKeyGroup: String?
  
  /// A list of name for Objects that implement this Interface
  public let implementingObjects: [String]

  /// Designated Initializer
  ///
  /// - Parameters:
  ///   - name: The name of the ``Interface`` in the GraphQL schema.
  ///   - keyFields: A list of field names that are used to uniquely identify an instance of an
  ///   object implementing this interface.
  ///   - implementingObjects: A list of names for the objects that implement this interface.
  ///   - uniqueKeyGroup: The group the cache keys of objects keyed by this interface are prefixed
  ///   with, in place of the object's typename.
  public init(
    name: String,
    keyFields: [String]? = nil,
    implementingObjects: [String],
    uniqueKeyGroup: String? = nil
  ) {
    self.name = name
    if keyFields?.isEmpty == false {
      self.keyFields = keyFields
    } else {
      self.keyFields = nil
    }
    self.implementingObjects = implementingObjects
    self.uniqueKeyGroup = uniqueKeyGroup
  }
}
