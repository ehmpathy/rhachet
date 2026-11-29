## what

break the require cycle inside declastruct-aws, then publish.

## why

`dpdm --transform` over `declastruct-aws@1.10.1` reports a cycle in its own dist:

- `dist/contract/sdks/index.js` <-> `dist/domain.operations/provider/getDeclastructAwsProvider.js`

it also carries its own older aws-sdk / smithy copies (`@aws-sdk/client-sts`, `@aws-sdk/nested-clients`
3.943, `@aws-crypto/crc32`) that dpdm flags.

ehmpathy/rhachet loads declastruct-aws as an optional peer, by dynamic import, for its `aws.params`
keyrack vault. it is a devDependency there, so its `.dpdmrc.yaml` excludes it with a citation to this
issue. a consumer who installs the peer still loads the cycle at runtime; the exclude should go once
this ships.

## done when

- a published declastruct-aws whose own dist has no require cycle (`dpdm --transform` reports 0 over its
  entry)
- its aws-sdk deps are on releases dpdm reports clean
