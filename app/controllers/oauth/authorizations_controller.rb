# Asks a person before an AI app connects. The consent page in the dashboard shows the request and sends their answer here.
class Oauth::AuthorizationsController < Doorkeeper::AuthorizationsController
  skip_before_action :authenticate_user!, :authenticate_resource_owner!, only: :new
  # Doorkeeper lets a request without a person reach every action but create.
  before_action :validate_resource_owner, except: :new
  before_action :refuse_form_post, except: :new

  # The AI app opens this address in a browser. Nothing in the request is trusted yet, so it only leads to our own page.
  def new
    redirect_to "/app/oauth/authorize?#{request.query_string}"
  end

  def details
    return render_error unless pre_auth.authorizable?

    render json: {
      client: client_details,
      redirect_host: URI.parse(pre_auth.redirect_uri).host,
      scopes: pre_auth.scopes.to_a,
      accounts: Magpie::McpConnection.accounts_for(current_resource_owner).order(:name).select(:id, :name).map do |account|
        { id: account.id, name: account.name }
      end
    }
  end

  private

  # Doorkeeper sends even its refusals the form_post way, and doesn't check the response mode of a no.
  def refuse_form_post
    render_error if pre_auth.form_post_response? && !pre_auth.authorizable?
  end

  # Doorkeeper puts the host in front of the name. The page shows the host on its own line.
  def client_details
    host = URI.parse(pre_auth.client.uid).host
    { name: pre_auth.client.name.delete_prefix("#{host}: "), host: host }
  end
end
